import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type {
  ManutencaoAutonoma,
  AlertaCorretivo,
  Maquina,
  Funcao,
} from "@/lib/db/types";
import { sortMaquinas } from "@/lib/sortMaquinas";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  LabelList,
} from "recharts";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/gestao")({
  component: PainelGerencial,
});

const STATUS_COLORS = {
  "Liberada": "#16a34a",
  "Liberada com Pendência": "#eab308",
  "Não Liberada": "#dc2626",
};

interface ManutRow extends ManutencaoAutonoma {
  profiles?: { funcao: Funcao } | null;
}

function PainelGerencial() {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Carregando…</div>;
  }
  const isGestao = profile?.funcao === "Gestão";
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b-2 border-primary">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-primary">Painel Gerencial — Usinagem II</h1>
            <p className="text-sm text-muted-foreground">{profile?.nome_completo} · {profile?.funcao}</p>
          </div>
          <div className="flex items-center gap-1">
            {!isGestao && <Link to="/manutencao" className="btn-senai">Manutenção</Link>}
            <button
              onClick={() => signOut().then(() => navigate({ to: "/login" }))}
              className="px-4 py-2 rounded-md border border-border hover:bg-muted text-sm"
            >
              Sair
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-6 py-6"><PainelGerencialBody /></main>
    </div>
  );
}

export function PainelGerencialBody({ mostrarNI = false }: { mostrarNI?: boolean } = {}) {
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
        .select("*, profiles(funcao)")
        .order("data_hora", { ascending: false })
        .limit(5000),
      supabase.from("alertas_corretivos").select("*"),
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
      .channel("painel-gerencial")
      .on("postgres_changes", { event: "*", schema: "public", table: "manutencoes_autonomas" }, () => fetchData())
      .on("postgres_changes", { event: "*", schema: "public", table: "alertas_corretivos" }, () => fetchData())
      .on("postgres_changes", { event: "*", schema: "public", table: "maquinas" }, () => fetchData())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, fetchData]);

  // Contagens
  const total = manuts.length;
  const countByFuncao = (f: Funcao) => manuts.filter((x) => x.profiles?.funcao === f).length;
  const aprendizagem = countByFuncao("Aprendizagem");
  const tecnico = countByFuncao("Técnico");
  const fic = countByFuncao("FIC");
  const docente = countByFuncao("Docente") + countByFuncao("Instrutor");
  const manutencao = countByFuncao("Manutenção Predial");
  const corretivasAbertas = alertas.filter((a) => a.status === "Em Aberto").length;
  const corretivasFinalizadas = alertas.filter((a) => a.status === "Finalizada").length;

  // Gráfico 1 — total por máquina
  const totalChart = useMemo(() => {
    return maquinas.map((m) => ({
      codigo: formatMaquinaCodigo(m, mostrarNI),
      total: manuts.filter((x) => x.maquina_id === m.id).length,
    }));
  }, [maquinas, manuts, mostrarNI]);

  // Gráfico 2 — 100% empilhado por máquina
  const stackChart = useMemo(() => {
    return maquinas.map((m) => {
      const itens = manuts.filter((x) => x.maquina_id === m.id);
      const t = itens.length;
      const l = itens.filter((x) => x.status_resultado === "Liberada").length;
      const p = itens.filter((x) => x.status_resultado === "Liberada com Pendência").length;
      const n = itens.filter((x) => x.status_resultado === "Não Liberada").length;
      return {
        codigo: formatMaquinaCodigo(m, mostrarNI),
        total: t,
        "Liberada": t > 0 ? (l / t) * 100 : 0,
        "Liberada com Pendência": t > 0 ? (p / t) * 100 : 0,
        "Não Liberada": t > 0 ? (n / t) * 100 : 0,
      };
    });
  }, [maquinas, manuts, mostrarNI]);

  const [openRelatorio, setOpenRelatorio] = useState<null | "Em Aberto" | "Finalizada">(null);
  const maquinaMap = useMemo(() => {
    const map = new Map<string, { codigo: string; tipo: string }>();
    maquinas.forEach((m) => map.set(m.id, { codigo: formatMaquinaCodigo(m, mostrarNI), tipo: m.tipo }));
    return map;
  }, [maquinas, mostrarNI]);

  // Filtros do dashboard de Finalizadas
  const [fTipo, setFTipo] = useState<string>("todos");
  const [fMaquina, setFMaquina] = useState<string>("todas");
  const [fInicio, setFInicio] = useState<string>("");
  const [fFim, setFFim] = useState<string>("");
  const [fBusca, setFBusca] = useState<string>("");

  const resetFiltros = () => {
    setFTipo("todos"); setFMaquina("todas"); setFInicio(""); setFFim(""); setFBusca("");
  };

  const alertasDoRelatorio = useMemo(() => {
    if (!openRelatorio) return [];
    const base = alertas.filter((a) => a.status === openRelatorio);
    const filtered = openRelatorio === "Finalizada"
      ? base.filter((a) => {
          const info = maquinaMap.get(a.maquina_id);
          if (fTipo !== "todos" && info?.tipo !== fTipo) return false;
          if (fMaquina !== "todas" && a.maquina_id !== fMaquina) return false;
          const ref = new Date(a.data_finalizacao ?? a.data_abertura);
          if (fInicio && ref < new Date(fInicio + "T00:00:00")) return false;
          if (fFim && ref > new Date(fFim + "T23:59:59")) return false;
          if (fBusca.trim()) {
            const q = fBusca.toLowerCase();
            const txt = `${a.descricao_problema ?? ""} ${a.numero_chamado ?? ""} ${info?.codigo ?? ""}`.toLowerCase();
            if (!txt.includes(q)) return false;
          }
          return true;
        })
      : base;
    return filtered.sort((a, b) => {
      const da = openRelatorio === "Finalizada"
        ? new Date(b.data_finalizacao ?? b.data_abertura).getTime()
        : new Date(b.data_abertura).getTime();
      const db = openRelatorio === "Finalizada"
        ? new Date(a.data_finalizacao ?? a.data_abertura).getTime()
        : new Date(a.data_abertura).getTime();
      return da - db;
    });
  }, [alertas, openRelatorio, maquinaMap, fTipo, fMaquina, fInicio, fFim, fBusca]);

  // Ranking de máquinas (aplica filtros)
  const rankingMaquinas = useMemo(() => {
    if (openRelatorio !== "Finalizada") return [];
    const counts = new Map<string, number>();
    alertasDoRelatorio.forEach((a) => counts.set(a.maquina_id, (counts.get(a.maquina_id) ?? 0) + 1));
    return Array.from(counts.entries())
      .map(([id, qtd]) => ({ codigo: maquinaMap.get(id)?.codigo ?? "—", qtd }))
      .sort((a, b) => b.qtd - a.qtd);
  }, [alertasDoRelatorio, openRelatorio, maquinaMap]);

  // Evolução mensal
  const evolucaoMensal = useMemo(() => {
    if (openRelatorio !== "Finalizada") return [];
    const counts = new Map<string, number>();
    alertasDoRelatorio.forEach((a) => {
      const d = new Date(a.data_finalizacao ?? a.data_abertura);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([mes, qtd]) => ({ mes, qtd }));
  }, [alertasDoRelatorio, openRelatorio]);

  // Tempo médio de resolução (horas)
  const tempoMedioHoras = useMemo(() => {
    if (openRelatorio !== "Finalizada") return 0;
    const com = alertasDoRelatorio.filter((a) => a.data_finalizacao);
    if (com.length === 0) return 0;
    const total = com.reduce((acc, a) => {
      const ms = new Date(a.data_finalizacao!).getTime() - new Date(a.data_abertura).getTime();
      return acc + Math.max(0, ms);
    }, 0);
    return total / com.length / 3600000;
  }, [alertasDoRelatorio, openRelatorio]);

  const maquinasUnicas = useMemo(
    () => new Set(alertasDoRelatorio.map((a) => a.maquina_id)).size,
    [alertasDoRelatorio],
  );

  const machineAxisWidth = mostrarNI ? 120 : 60;

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button onClick={fetchData} className="px-3 py-2 rounded-md border border-border hover:bg-muted text-sm">
          {carregando ? "Atualizando…" : "Atualizar"}
        </button>
      </div>

        {/* Cartões */}
        <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          <Kpi label="Verificações" value={total} bg="#bfdbfe" fg="#1e3a8a" />
          <Kpi label="Aprendizagem" value={aprendizagem} bg="#bbf7d0" fg="#166534" />
          <Kpi label="Técnico" value={tecnico} bg="#fef08a" fg="#854d0e" />
          <Kpi label="Formação Inicial" value={fic} bg="#fed7aa" fg="#9a3412" />
          <Kpi label="Instrutor" value={docente} bg="#e5e7eb" fg="#1f2937" />
          <Kpi label="Manutenção Predial" value={manutencao} bg="#93c5fd" fg="#1e3a8a" />
          <Kpi
            label="Corretivas em Aberto"
            value={corretivasAbertas}
            bg="#ddd6fe"
            fg="#5b21b6"
            onClick={() => setOpenRelatorio("Em Aberto")}
          />
          <Kpi
            label="Corretivas Finalizadas"
            value={corretivasFinalizadas}
            bg="#fde68a"
            fg="#854d0e"
            onClick={() => setOpenRelatorio("Finalizada")}
          />
        </section>

        {/* Gráficos */}
        <section className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-lg border border-border p-4 bg-card">
            <h2 className="text-sm font-bold text-center mb-3">TOTAL DE VERIFICAÇÕES POR MÁQUINA</h2>
            <div style={{ width: "100%", height: Math.max(320, totalChart.length * 22 + 40) }}>
              <ResponsiveContainer>
                <BarChart data={totalChart} layout="vertical" margin={{ left: 8, right: 32, top: 8, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis type="category" dataKey="codigo" width={machineAxisWidth} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="total" fill="#2563eb">
                    <LabelList dataKey="total" position="right" style={{ fontSize: 11 }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-lg border border-border p-4 bg-card">
            <h2 className="text-sm font-bold text-center mb-3">STATUS DAS VERIFICAÇÕES POR MÁQUINA (%)</h2>
            <div style={{ width: "100%", height: Math.max(360, stackChart.length * 22 + 40) }}>
              <ResponsiveContainer>
                <BarChart data={stackChart} stackOffset="expand" margin={{ left: 8, right: 8, top: 8, bottom: 60 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="codigo" tick={{ fontSize: 10 }} angle={-45} textAnchor="end" interval={0} height={15} />
                  <YAxis tickFormatter={(v) => `${Math.round(v * 100)}%`} domain={[0, 1]} />
                  <Tooltip
                    formatter={(value: number, name: string) => [`${value.toFixed(1)}%`, name]}
                    labelFormatter={(label, payload) => {
                      const t = payload?.[0]?.payload?.total;
                      return `${label} · ${t ?? 0} verif.`;
                    }}
                  />
                  <Bar dataKey="Liberada" stackId="s" fill={STATUS_COLORS["Liberada"]} />
                  <Bar dataKey="Liberada com Pendência" stackId="s" fill={STATUS_COLORS["Liberada com Pendência"]} />
                  <Bar dataKey="Não Liberada" stackId="s" fill={STATUS_COLORS["Não Liberada"]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs">
              {Object.entries(STATUS_COLORS).map(([status, color]) => (
                <span key={status} className="inline-flex items-center gap-1">
                  <span className="inline-block h-3 w-3" style={{ backgroundColor: color }} />
                  <span>{status}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        <Dialog open={openRelatorio !== null} onOpenChange={(o) => { if (!o) { setOpenRelatorio(null); resetFiltros(); } }}>
          <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {openRelatorio === "Em Aberto"
                  ? "Relatório — Corretivas em Aberto"
                  : "Dashboard — Corretivas Finalizadas"}
              </DialogTitle>
              <DialogDescription>
                {openRelatorio === "Em Aberto"
                  ? "Problemas atualmente em aberto, com descrição e máquina envolvida."
                  : "Análise de histórico — filtre por tipo, máquina, período ou texto para identificar recorrências."}
              </DialogDescription>
            </DialogHeader>

            {openRelatorio === "Finalizada" && (
              <>
                {/* Filtros */}
                <div className="rounded-md border border-border p-3 bg-muted/30 grid grid-cols-2 md:grid-cols-6 gap-2 text-xs">
                  <label className="flex flex-col gap-1">
                    <span className="font-semibold uppercase tracking-wide">Tipo</span>
                    <select value={fTipo} onChange={(e) => setFTipo(e.target.value)} className="border border-border rounded px-2 py-1 bg-white">
                      <option value="todos">Todos</option>
                      <option value="FF">FF</option>
                      <option value="FU">FU</option>
                      <option value="FC">FC</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-semibold uppercase tracking-wide">Máquina</span>
                    <select value={fMaquina} onChange={(e) => setFMaquina(e.target.value)} className="border border-border rounded px-2 py-1 bg-white">
                      <option value="todas">Todas</option>
                      {maquinas
                        .filter((m) => fTipo === "todos" || m.tipo === fTipo)
                        .map((m) => (
                          <option key={m.id} value={m.id}>{formatMaquinaCodigo(m, mostrarNI)}</option>
                        ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-semibold uppercase tracking-wide">De</span>
                    <input type="date" value={fInicio} onChange={(e) => setFInicio(e.target.value)} className="border border-border rounded px-2 py-1 bg-white" />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-semibold uppercase tracking-wide">Até</span>
                    <input type="date" value={fFim} onChange={(e) => setFFim(e.target.value)} className="border border-border rounded px-2 py-1 bg-white" />
                  </label>
                  <label className="flex flex-col gap-1 col-span-2">
                    <span className="font-semibold uppercase tracking-wide">Buscar</span>
                    <input
                      type="text"
                      placeholder="descrição, chamado, código…"
                      value={fBusca}
                      onChange={(e) => setFBusca(e.target.value)}
                      className="border border-border rounded px-2 py-1 bg-white"
                    />
                  </label>
                  <div className="col-span-2 md:col-span-6 flex justify-end">
                    <button onClick={resetFiltros} className="text-xs px-2 py-1 rounded border border-border hover:bg-white">
                      Limpar filtros
                    </button>
                  </div>
                </div>

                {/* KPIs do filtro */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-md border border-border p-3 text-center bg-card">
                    <p className="text-[10px] font-bold uppercase text-muted-foreground">Total</p>
                    <p className="text-2xl font-extrabold">{alertasDoRelatorio.length}</p>
                  </div>
                  <div className="rounded-md border border-border p-3 text-center bg-card">
                    <p className="text-[10px] font-bold uppercase text-muted-foreground">Máquinas envolvidas</p>
                    <p className="text-2xl font-extrabold">{maquinasUnicas}</p>
                  </div>
                  <div className="rounded-md border border-border p-3 text-center bg-card">
                    <p className="text-[10px] font-bold uppercase text-muted-foreground">Tempo médio</p>
                    <p className="text-2xl font-extrabold">
                      {tempoMedioHoras > 0 ? `${tempoMedioHoras.toFixed(1)}h` : "—"}
                    </p>
                  </div>
                </div>

                {/* Gráficos */}
                <div className="grid md:grid-cols-2 gap-3">
                  <div className="rounded-md border border-border p-3 bg-card">
                    <p className="text-xs font-bold uppercase mb-2">Top máquinas recorrentes</p>
                    <div style={{ width: "100%", height: Math.max(200, Math.min(rankingMaquinas.length, 10) * 28 + 40) }}>
                      <ResponsiveContainer>
                        <BarChart data={rankingMaquinas.slice(0, 10)} layout="vertical" margin={{ left: 8, right: 24, top: 4, bottom: 4 }}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis type="number" allowDecimals={false} />
                          <YAxis type="category" dataKey="codigo" width={machineAxisWidth} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="qtd" fill="#dc2626">
                            <LabelList dataKey="qtd" position="right" style={{ fontSize: 11 }} />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="rounded-md border border-border p-3 bg-card">
                    <p className="text-xs font-bold uppercase mb-2">Evolução mensal</p>
                    <div style={{ width: "100%", height: 240 }}>
                      <ResponsiveContainer>
                        <BarChart data={evolucaoMensal} margin={{ left: 8, right: 8, top: 4, bottom: 24 }}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="mes" tick={{ fontSize: 10 }} angle={-45} textAnchor="end" interval={0} />
                          <YAxis allowDecimals={false} />
                          <Tooltip />
                          <Bar dataKey="qtd" fill="#2563eb">
                            <LabelList dataKey="qtd" position="top" style={{ fontSize: 10 }} />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </>
            )}

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase text-muted-foreground pt-2">
                Registros ({alertasDoRelatorio.length})
              </p>
              {alertasDoRelatorio.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-6">Nenhum registro.</p>
              )}
              {alertasDoRelatorio.map((a) => {
                const info = maquinaMap.get(a.maquina_id);
                return (
                  <div key={a.id} className="rounded-md border border-border p-3 text-sm">
                    <div className="flex items-center justify-between gap-3 mb-1">
                      <div className="font-semibold">
                        {info?.codigo ?? "—"}
                        {info?.tipo && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-muted">{info.tipo}</span>}
                        {a.numero_chamado && <span className="ml-2 text-xs text-muted-foreground">#{a.numero_chamado}</span>}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Aberto: {new Date(a.data_abertura).toLocaleString("pt-BR")}
                        {a.data_finalizacao && (
                          <> · Finalizado: {new Date(a.data_finalizacao).toLocaleString("pt-BR")}</>
                        )}
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap text-foreground">
                      {a.descricao_problema?.trim() || <span className="text-muted-foreground italic">Sem descrição.</span>}
                    </p>
                  </div>
                );
              })}
            </div>
          </DialogContent>
        </Dialog>
    </div>
  );
}


function formatMaquinaCodigo(maquina: Maquina, mostrarNI: boolean): string {
  if (!mostrarNI || maquina.NI === null || maquina.NI === undefined || String(maquina.NI).trim() === "") {
    return maquina.codigo;
  }
  return `${maquina.codigo} - ${String(maquina.NI).trim()}`;
}

function Kpi({
  label,
  value,
  bg,
  fg,
  onClick,
}: {
  label: string;
  value: number;
  bg: string;
  fg: string;
  onClick?: () => void;
}) {
  const clickable = typeof onClick === "function";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!clickable}
      className={`rounded-md border border-border p-3 text-center w-full ${clickable ? "cursor-pointer hover:brightness-95 transition" : "cursor-default"}`}
      style={{ backgroundColor: bg, color: fg }}
    >
      <p className="text-[10px] font-bold uppercase tracking-wide">{label}</p>
      <p className="text-3xl font-extrabold leading-none mt-1">{value}</p>
    </button>
  );
}
