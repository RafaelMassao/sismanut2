import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type {
  ManutencaoAutonoma,
  AlertaCorretivo,
  Maquina,
  StatusResultado,
} from "@/lib/db/types";
import { sortMaquinas } from "@/lib/sortMaquinas";

export const Route = createFileRoute("/painel-docente")({
  component: PainelOperacionalPage,
});

type StatusVisual = StatusResultado | "Verificação Pendente" | "Indicação de Manutenção";

const STATUS_BG: Record<StatusVisual, string> = {
  "Liberada": "#16a34a",
  "Liberada com Pendência": "#eab308",
  "Verificação Pendente": "#9ca3af",
  "Indicação de Manutenção": "#7c3aed",
  "Não Liberada": "#dc2626",
};

const STATUS_TEXT: Record<StatusVisual, string> = {
  "Liberada": "#ffffff",
  "Liberada com Pendência": "#1f2937",
  "Verificação Pendente": "#ffffff",
  "Indicação de Manutenção": "#ffffff",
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

function PainelOperacionalPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Carregando…</div>;
  }
  return <PainelOperacionalBody />;
}

export function PainelOperacionalBody({ mostrarNI = false }: { mostrarNI?: boolean } = {}) {
  const { user } = useAuth();

  const [maquinas, setMaquinas] = useState<Maquina[]>([]);
  const [manuts, setManuts] = useState<ManutRow[]>([]);
  const [alertas, setAlertas] = useState<AlertaCorretivo[]>([]);
  const [carregando, setCarregando] = useState(false);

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
    setMaquinas(sortMaquinas((maq as Maquina[]) ?? []));
    setManuts((m as unknown as ManutRow[]) ?? []);
    setAlertas((ale as AlertaCorretivo[]) ?? []);
    setCarregando(false);
  }, [user]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Realtime: refetch quando qualquer registro relevante muda
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel("painel-operacional")
      .on("postgres_changes", { event: "*", schema: "public", table: "manutencoes_autonomas" }, () => fetchData())
      .on("postgres_changes", { event: "*", schema: "public", table: "alertas_corretivos" }, () => fetchData())
      .on("postgres_changes", { event: "*", schema: "public", table: "maquinas" }, () => fetchData())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, fetchData]);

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
      if (corretivasAbertas.has(m.id)) statusVisual = "Indicação de Manutenção";
      else if (!atual) statusVisual = "Verificação Pendente";
      else if (daysSince(atual.data_hora) >= 7) statusVisual = "Verificação Pendente";
      else statusVisual = atual.status_resultado;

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

  return (
    <div>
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
                <td className="px-3 py-2 font-semibold whitespace-nowrap min-w-[140px]">
                  {l.hoje && <span className="inline-block w-2 h-2 rounded-full bg-blue-500 mr-2 align-middle" aria-label="Verificada hoje" />}
                  {formatMaquinaCodigo(l.maquina, mostrarNI)}
                </td>
                <StatusCell value={l.turno2} />
                <StatusCell value={l.turno1} />
                <StatusCell value={l.turnoAtual} />
                <td className="px-3 py-2 whitespace-nowrap">{l.ultimaData ? formatDateTime(l.ultimaData) : "—"}</td>
                <td className="px-3 py-2"><StatusBadge status={l.statusVisual} /></td>
                <td className="px-3 py-2">{l.verificador}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function formatMaquinaCodigo(maquina: Maquina, mostrarNI: boolean): string {
  if (!mostrarNI || maquina.NI === null || maquina.NI === undefined || String(maquina.NI).trim() === "") {
    return maquina.codigo;
  }
  return `${maquina.codigo} - ${String(maquina.NI).trim()}`;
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
  const items: StatusVisual[] = ["Liberada", "Liberada com Pendência", "Verificação Pendente", "Indicação de Manutenção", "Não Liberada"];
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
