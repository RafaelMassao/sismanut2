import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type {
  ManutencaoAutonoma,
  AlertaCorretivo,
  Maquina,
  MachineType,
  StatusResultado,
} from "@/lib/db/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  CartesianGrid,
} from "recharts";

export const Route = createFileRoute("/painel-docente")({
  component: PainelDocente,
});

const STATUS_COLORS: Record<StatusResultado, string> = {
  "Liberada": "#16a34a",
  "Liberada com Pendência": "#eab308",
  "Não Liberada": "#dc2626",
};

const TIPO_LABEL: Record<MachineType, string> = {
  TM: "Torno Mecânico",
  RC: "Retífica Cilíndrica",
  ME: "Máquina de Eletroerosão",
};

type PeriodoKind = "semestre" | "ano" | "tudo";

interface PeriodoOpt {
  id: string;
  label: string;
  kind: PeriodoKind;
  start?: Date;
  end?: Date;
}

function buildPeriodoOptions(): PeriodoOpt[] {
  const now = new Date();
  const y = now.getFullYear();
  const opts: PeriodoOpt[] = [];
  // semestres dos últimos 2 anos
  for (let yy = y; yy >= y - 1; yy--) {
    opts.push({
      id: `s2-${yy}`,
      label: `2º semestre ${yy}`,
      kind: "semestre",
      start: new Date(yy, 6, 1),
      end: new Date(yy + 1, 0, 1),
    });
    opts.push({
      id: `s1-${yy}`,
      label: `1º semestre ${yy}`,
      kind: "semestre",
      start: new Date(yy, 0, 1),
      end: new Date(yy, 6, 1),
    });
  }
  opts.push({
    id: `ano-${y}`,
    label: `Ano ${y}`,
    kind: "ano",
    start: new Date(y, 0, 1),
    end: new Date(y + 1, 0, 1),
  });
  opts.push({
    id: `ano-${y - 1}`,
    label: `Ano ${y - 1}`,
    kind: "ano",
    start: new Date(y - 1, 0, 1),
    end: new Date(y, 0, 1),
  });
  opts.push({ id: "tudo", label: "Todo o histórico", kind: "tudo" });
  return opts;
}

function defaultPeriodoId(): string {
  const now = new Date();
  return now.getMonth() < 6 ? `s1-${now.getFullYear()}` : `s2-${now.getFullYear()}`;
}

interface ManutRow extends ManutencaoAutonoma {
  maquinas?: { codigo: string; tipo: MachineType } | null;
  profiles?: { nome_completo: string } | null;
}

function PainelDocente() {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();

  const periodos = useMemo(buildPeriodoOptions, []);
  const [periodoId, setPeriodoId] = useState<string>(defaultPeriodoId());
  const periodo = periodos.find((p) => p.id === periodoId)!;

  const [maquinas, setMaquinas] = useState<Maquina[]>([]);
  const [manuts, setManuts] = useState<ManutRow[]>([]);
  const [alertasAbertos, setAlertasAbertos] = useState<AlertaCorretivo[]>([]);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  const fetchData = useCallback(async () => {
    if (!user) return;
    setCarregando(true);
    let q = supabase
      .from("manutencoes_autonomas")
      .select("*, maquinas(codigo, tipo), profiles(nome_completo)")
      .order("data_hora", { ascending: false });
    if (periodo.start) q = q.gte("data_hora", periodo.start.toISOString());
    if (periodo.end) q = q.lt("data_hora", periodo.end.toISOString());
    const [{ data: m }, { data: maq }, { data: ale }] = await Promise.all([
      q,
      supabase.from("maquinas").select("*").order("codigo"),
      supabase.from("alertas_corretivos").select("*").eq("status", "Em Aberto"),
    ]);
    setManuts((m as unknown as ManutRow[]) ?? []);
    setMaquinas((maq as Maquina[]) ?? []);
    setAlertasAbertos((ale as AlertaCorretivo[]) ?? []);
    setCarregando(false);
  }, [user, periodo]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // KPIs
  const total = manuts.length;
  const liberadas = manuts.filter((x) => x.status_resultado === "Liberada").length;
  const pendentes = manuts.filter((x) => x.status_resultado === "Liberada com Pendência").length;
  const naoLiberadas = manuts.filter((x) => x.status_resultado === "Não Liberada").length;
  const pctLiberadas = total > 0 ? Math.round((liberadas / total) * 100) : 0;

  // Gráfico: 100% empilhado por máquina
  const chartData = useMemo(() => {
    return maquinas.map((m) => {
      const itens = manuts.filter((x) => x.maquina_id === m.id);
      const t = itens.length;
      const l = itens.filter((x) => x.status_resultado === "Liberada").length;
      const p = itens.filter((x) => x.status_resultado === "Liberada com Pendência").length;
      const n = itens.filter((x) => x.status_resultado === "Não Liberada").length;
      return {
        codigo: m.codigo,
        tipo: m.tipo,
        total: t,
        "Liberada": t > 0 ? (l / t) * 100 : 0,
        "Liberada com Pendência": t > 0 ? (p / t) * 100 : 0,
        "Não Liberada": t > 0 ? (n / t) * 100 : 0,
      };
    }).filter((d) => d.total > 0);
  }, [maquinas, manuts]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Carregando…</div>;
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b-2 border-primary">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-primary">Painel Operacional</h1>
            <p className="text-sm text-muted-foreground">
              {profile?.nome_completo} · {profile?.funcao}
            </p>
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

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* Filtro de período */}
        <section className="flex items-end gap-4 flex-wrap">
          <div className="w-64">
            <label className="text-sm font-medium block mb-1">Período</label>
            <Select value={periodoId} onValueChange={setPeriodoId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {periodos.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {carregando && <span className="text-sm text-muted-foreground pb-2">Atualizando…</span>}
        </section>

        {/* KPIs */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Manutenções no período" value={total} />
          <KpiCard label="% Liberadas" value={`${pctLiberadas}%`} accent="green" />
          <KpiCard label="Com Pendência" value={pendentes} accent="yellow" />
          <KpiCard label="Não Liberadas + Alertas abertos" value={`${naoLiberadas} / ${alertasAbertos.length}`} accent="red" />
        </section>

        {/* Gráfico empilhado 100% */}
        <section className="rounded-lg border border-border p-6 bg-card">
          <h2 className="text-lg font-semibold text-primary mb-1">Status de verificação por máquina (%)</h2>
          <p className="text-xs text-muted-foreground mb-4">Apenas máquinas com registros no período selecionado.</p>
          {chartData.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sem dados no período.</p>
          ) : (
            <div style={{ width: "100%", height: Math.max(280, chartData.length * 28 + 80) }}>
              <ResponsiveContainer>
                <BarChart data={chartData} layout="vertical" stackOffset="expand" margin={{ left: 8, right: 16, top: 8, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tickFormatter={(v) => `${Math.round(v * 100)}%`} domain={[0, 1]} />
                  <YAxis type="category" dataKey="codigo" width={80} />
                  <Tooltip
                    formatter={(value: number, name: string) => [`${value.toFixed(1)}%`, name]}
                    labelFormatter={(label, payload) => {
                      const t = payload?.[0]?.payload?.total;
                      return `${label} · ${t ?? 0} manut.`;
                    }}
                  />
                  <Legend />
                  <Bar dataKey="Liberada" stackId="s" fill={STATUS_COLORS["Liberada"]} />
                  <Bar dataKey="Liberada com Pendência" stackId="s" fill={STATUS_COLORS["Liberada com Pendência"]} />
                  <Bar dataKey="Não Liberada" stackId="s" fill={STATUS_COLORS["Não Liberada"]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Últimas manutenções */}
        <section className="rounded-lg border border-border p-6 bg-card">
          <h2 className="text-lg font-semibold text-primary mb-3">Últimas manutenções</h2>
          {manuts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma manutenção no período.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-border">
                    <th className="py-2 pr-4">Data</th>
                    <th className="py-2 pr-4">Máquina</th>
                    <th className="py-2 pr-4">Tipo</th>
                    <th className="py-2 pr-4">Turno</th>
                    <th className="py-2 pr-4">Usuário</th>
                    <th className="py-2 pr-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {manuts.slice(0, 20).map((m) => (
                    <tr key={m.id} className="border-b border-border/50">
                      <td className="py-2 pr-4">{new Date(m.data_hora).toLocaleString("pt-BR")}</td>
                      <td className="py-2 pr-4 font-medium">{m.maquinas?.codigo ?? "—"}</td>
                      <td className="py-2 pr-4">{m.maquinas ? TIPO_LABEL[m.maquinas.tipo] : "—"}</td>
                      <td className="py-2 pr-4">{m.turno}</td>
                      <td className="py-2 pr-4">{m.profiles?.nome_completo ?? "—"}</td>
                      <td className="py-2 pr-4">
                        <span
                          className="inline-block px-2 py-0.5 rounded text-xs font-medium text-white"
                          style={{ backgroundColor: STATUS_COLORS[m.status_resultado] }}
                        >
                          {m.status_resultado}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function KpiCard({ label, value, accent }: { label: string; value: string | number; accent?: "green" | "yellow" | "red" }) {
  const color =
    accent === "green" ? "text-green-700" :
    accent === "yellow" ? "text-yellow-700" :
    accent === "red" ? "text-red-700" : "text-primary";
  return (
    <div className="rounded-lg border border-border p-4 bg-card">
      <p className="text-xs text-muted-foreground uppercase tracking-wide">{label}</p>
      <p className={`text-3xl font-bold mt-1 ${color}`}>{value}</p>
    </div>
  );
}
