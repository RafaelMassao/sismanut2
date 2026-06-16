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
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend as RLegend,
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
            <h1 className="text-2xl font-bold text-primary">Painel Gerencial — Usinagem I</h1>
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

export function PainelGerencialBody() {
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
    setMaquinas((maq as Maquina[]) ?? []);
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
  const docente = countByFuncao("Docente");
  const manutencao = countByFuncao("Manutenção Predial");
  const corretivasAbertas = alertas.filter((a) => a.status === "Em Aberto").length;
  const corretivasFinalizadas = alertas.filter((a) => a.status === "Finalizada").length;

  // Gráfico 1 — total por máquina
  const totalChart = useMemo(() => {
    return maquinas.map((m) => ({
      codigo: m.codigo,
      total: manuts.filter((x) => x.maquina_id === m.id).length,
    }));
  }, [maquinas, manuts]);

  // Gráfico 2 — 100% empilhado por máquina
  const stackChart = useMemo(() => {
    return maquinas.map((m) => {
      const itens = manuts.filter((x) => x.maquina_id === m.id);
      const t = itens.length;
      const l = itens.filter((x) => x.status_resultado === "Liberada").length;
      const p = itens.filter((x) => x.status_resultado === "Liberada com Pendência").length;
      const n = itens.filter((x) => x.status_resultado === "Não Liberada").length;
      return {
        codigo: m.codigo,
        total: t,
        "Liberada": t > 0 ? (l / t) * 100 : 0,
        "Liberada com Pendência": t > 0 ? (p / t) * 100 : 0,
        "Não Liberada": t > 0 ? (n / t) * 100 : 0,
      };
    });
  }, [maquinas, manuts]);

  const [openRelatorio, setOpenRelatorio] = useState<null | "Em Aberto" | "Finalizada">(null);
  const maquinaMap = useMemo(() => {
    const map = new Map<string, { codigo: string; tipo: string }>();
    maquinas.forEach((m) => map.set(m.id, { codigo: m.codigo, tipo: m.tipo }));
    return map;
  }, [maquinas]);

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
          <Kpi label="Docente" value={docente} bg="#e5e7eb" fg="#1f2937" />
          <Kpi label="Manu." value={manutencao} bg="#93c5fd" fg="#1e3a8a" />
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
                  <YAxis type="category" dataKey="codigo" width={60} tick={{ fontSize: 11 }} />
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
            <div style={{ width: "100%", height: Math.max(320, stackChart.length * 22 + 60) }}>
              <ResponsiveContainer>
                <BarChart data={stackChart} stackOffset="expand" margin={{ left: 8, right: 8, top: 8, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="codigo" tick={{ fontSize: 10 }} angle={-45} textAnchor="end" interval={0} />
                  <YAxis tickFormatter={(v) => `${Math.round(v * 100)}%`} domain={[0, 1]} />
                  <Tooltip
                    formatter={(value: number, name: string) => [`${value.toFixed(1)}%`, name]}
                    labelFormatter={(label, payload) => {
                      const t = payload?.[0]?.payload?.total;
                      return `${label} · ${t ?? 0} verif.`;
                    }}
                  />
                  <RLegend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Liberada" stackId="s" fill={STATUS_COLORS["Liberada"]} />
                  <Bar dataKey="Liberada com Pendência" stackId="s" fill={STATUS_COLORS["Liberada com Pendência"]} />
                  <Bar dataKey="Não Liberada" stackId="s" fill={STATUS_COLORS["Não Liberada"]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        <Dialog open={openRelatorio !== null} onOpenChange={(o) => !o && setOpenRelatorio(null)}>
          <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {openRelatorio === "Em Aberto"
                  ? "Relatório — Corretivas em Aberto"
                  : "Relatório — Corretivas Finalizadas"}
              </DialogTitle>
              <DialogDescription>
                {openRelatorio === "Em Aberto"
                  ? "Problemas atualmente em aberto, com descrição e máquina envolvida."
                  : "Histórico de corretivas finalizadas — útil para identificar máquinas problemáticas e problemas recorrentes."}
              </DialogDescription>
            </DialogHeader>

            {openRelatorio === "Finalizada" && rankingMaquinas.length > 0 && (
              <div className="rounded-md border border-border p-3 bg-muted/30">
                <p className="text-xs font-bold uppercase tracking-wide mb-2">Máquinas com mais corretivas finalizadas</p>
                <div className="flex flex-wrap gap-2">
                  {rankingMaquinas.map((r) => (
                    <span key={r.codigo} className="text-xs px-2 py-1 rounded bg-white border border-border">
                      <strong>{r.codigo}</strong> · {r.qtd}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              {alertasDoRelatorio.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-6">Nenhum registro.</p>
              )}
              {alertasDoRelatorio.map((a) => (
                <div key={a.id} className="rounded-md border border-border p-3 text-sm">
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <div className="font-semibold">
                      {maquinaMap.get(a.maquina_id) ?? "—"}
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
              ))}
            </div>
          </DialogContent>
        </Dialog>
    </div>
  );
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
