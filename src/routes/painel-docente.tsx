import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type {
  ManutencaoAutonoma,
  AlertaCorretivo,
  Maquina,
  StatusResultado,
} from "@/lib/db/types";

export const Route = createFileRoute("/painel-docente")({
  component: PainelOperacional,
});

type StatusVisual = StatusResultado | "Verificação Pendente" | "Manutenção";

const STATUS_BG: Record<StatusVisual, string> = {
  "Liberada": "#16a34a",                 // verde
  "Liberada com Pendência": "#eab308",   // amarelo
  "Verificação Pendente": "#9ca3af",     // cinza
  "Manutenção": "#7c3aed",               // roxo
  "Não Liberada": "#dc2626",             // vermelho
};

const STATUS_TEXT: Record<StatusVisual, string> = {
  "Liberada": "#ffffff",
  "Liberada com Pendência": "#1f2937",
  "Verificação Pendente": "#ffffff",
  "Manutenção": "#ffffff",
  "Não Liberada": "#ffffff",
};

interface ManutRow extends ManutencaoAutonoma {
  profiles?: { nome_completo: string } | null;
}

function isToday(iso: string): boolean {
  const d = new Date(iso);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
}

function daysSince(iso: string): number {
  const ms = Date.now() - new Date(iso).getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function PainelOperacional() {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();

  const [maquinas, setMaquinas] = useState<Maquina[]>([]);
  const [manuts, setManuts] = useState<ManutRow[]>([]);
  const [alertas, setAlertas] = useState<AlertaCorretivo[]>([]);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  const fetchData = useCallback(async () => {
    if (!user) return;
    setCarregando(true);
    const [{ data: maq }, { data: m }, { data: ale }] = await Promise.all([
      supabase.from("maquinas").select("*").order("codigo"),
      supabase
        .from("manutencoes_autonomas")
        .select("*, profiles(nome_completo)")
        .order("data_hora", { ascending: false })
        .limit(2000),
      supabase.from("alertas_corretivos").select("*").eq("status", "Em Aberto"),
    ]);
    setMaquinas((maq as Maquina[]) ?? []);
    setManuts((m as unknown as ManutRow[]) ?? []);
    setAlertas((ale as AlertaCorretivo[]) ?? []);
    setCarregando(false);
  }, [user]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Para cada máquina: últimas 3 manutenções (desc) + status atual
  const linhas = useMemo(() => {
    const corretivasAbertas = new Set(alertas.map((a) => a.maquina_id));
    return maquinas.map((m) => {
      const itens = manuts
        .filter((x) => x.maquina_id === m.id)
        .sort((a, b) => new Date(b.data_hora).getTime() - new Date(a.data_hora).getTime());
      const atual = itens[0];
      const ant1 = itens[1];
      const ant2 = itens[2];

      let statusVisual: StatusVisual;
      if (corretivasAbertas.has(m.id)) {
        statusVisual = "Manutenção";
      } else if (!atual) {
        statusVisual = "Verificação Pendente";
      } else if (daysSince(atual.data_hora) >= 7) {
        statusVisual = "Verificação Pendente";
      } else {
        statusVisual = atual.status_resultado;
      }

      const hoje = atual ? isToday(atual.data_hora) : false;
      return {
        maquina: m,
        turnoAtual: atual?.status_resultado ?? null,
        turno1: ant1?.status_resultado ?? null,
        turno2: ant2?.status_resultado ?? null,
        ultimaData: atual?.data_hora ?? null,
        verificador: atual?.profiles?.nome_completo ?? "—",
        statusVisual,
        hoje,
      };
    });
  }, [maquinas, manuts, alertas]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Carregando…</div>;
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b-2 border-primary">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-primary">Painel Operacional — Usinagem I</h1>
            <p className="text-sm text-muted-foreground">{profile?.nome_completo} · {profile?.funcao}</p>
          </div>
          <div className="flex items-center gap-1">
            <Link to="/docente" className="btn-senai">Voltar</Link>
            <button
              onClick={() => signOut().then(() => navigate({ to: "/login" }))}
              className="px-4 py-2 rounded-md border border-border hover:bg-muted text-sm"
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6">
        <div className="flex items-center justify-between mb-3">
          <Legend />
          <button onClick={fetchData} className="text-sm px-3 py-1 rounded border border-border hover:bg-muted">
            {carregando ? "Atualizando…" : "Atualizar"}
          </button>
        </div>

        <div className="rounded-lg border border-border overflow-x-auto bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr className="text-left">
                <Th>Máquina</Th>
                <Th>Turno -2</Th>
                <Th>Turno -1</Th>
                <Th>Turno Atual</Th>
                <Th>Última Verificação</Th>
                <Th>Status Atual</Th>
                <Th>Verificador</Th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr
                  key={l.maquina.id}
                  className="border-t border-border"
                  style={l.hoje ? { backgroundColor: "rgba(59,130,246,0.10)" } : undefined}
                  title={l.hoje ? "Verificação registrada hoje" : undefined}
                >
                  <td className="px-3 py-2 font-semibold">
                    {l.hoje && <span className="inline-block w-2 h-2 rounded-full bg-blue-500 mr-2 align-middle" aria-label="Verificada hoje" />}
                    {l.maquina.codigo}
                  </td>
                  <StatusCell value={l.turno2} />
                  <StatusCell value={l.turno1} />
                  <StatusCell value={l.turnoAtual} />
                  <td className="px-3 py-2 whitespace-nowrap">{l.ultimaData ? formatDateTime(l.ultimaData) : "—"}</td>
                  <td className="px-3 py-2">
                    <StatusBadge status={l.statusVisual} />
                  </td>
                  <td className="px-3 py-2">{l.verificador}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="px-3 py-2 text-xs uppercase tracking-wide text-muted-foreground font-semibold">{children}</th>;
}

function StatusCell({ value }: { value: StatusResultado | null }) {
  if (!value) return <td className="px-3 py-2 text-muted-foreground">—</td>;
  return (
    <td className="px-3 py-2">
      <span
        className="inline-block px-2 py-0.5 rounded text-xs font-semibold"
        style={{ backgroundColor: STATUS_BG[value], color: STATUS_TEXT[value] }}
      >
        {value.toUpperCase()}
      </span>
    </td>
  );
}

function StatusBadge({ status }: { status: StatusVisual }) {
  return (
    <span
      className="inline-block px-2 py-1 rounded text-xs font-bold tracking-wide"
      style={{ backgroundColor: STATUS_BG[status], color: STATUS_TEXT[status] }}
    >
      {status.toUpperCase()}
    </span>
  );
}

function Legend() {
  const items: StatusVisual[] = ["Liberada", "Liberada com Pendência", "Verificação Pendente", "Manutenção", "Não Liberada"];
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      {items.map((s) => (
        <span key={s} className="inline-flex items-center gap-1">
          <span className="inline-block w-3 h-3 rounded" style={{ backgroundColor: STATUS_BG[s] }} />
          <span className="text-muted-foreground">{s}</span>
        </span>
      ))}
      <span className="inline-flex items-center gap-1 ml-2">
        <span className="inline-block w-3 h-3 rounded bg-blue-500" />
        <span className="text-muted-foreground">Verificada hoje</span>
      </span>
    </div>
  );
}
