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
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b-2 border-primary">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-primary">Painel Gerencial — Usinagem I</h1>
            <p className="text-sm text-muted-foreground">{profile?.nome_completo} · {profile?.funcao}</p>
          </div>
          <div className="flex items-center gap-1">
            <Link to="/manutencao" className="btn-senai">Manutenção</Link>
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

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Carregando…</div>;
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b-2 border-primary">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-primary">Painel Gerencial — Usinagem I</h1>
            <p className="text-sm text-muted-foreground">{profile?.nome_completo} · {profile?.funcao}</p>
          </div>
          <div className="flex items-center gap-1">
            <Link to="/manutencao" className="btn-senai">Manutenção</Link>
            <button onClick={fetchData} className="px-3 py-2 rounded-md border border-border hover:bg-muted text-sm">
              {carregando ? "Atualizando…" : "Atualizar"}
            </button>
            <button
              onClick={() => signOut().then(() => navigate({ to: "/login" }))}
              className="px-4 py-2 rounded-md border border-border hover:bg-muted text-sm"
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Cartões */}
        <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          <Kpi label="Verificações" value={total} bg="#bfdbfe" fg="#1e3a8a" />
          <Kpi label="Aprendizagem" value={aprendizagem} bg="#bbf7d0" fg="#166534" />
          <Kpi label="Técnico" value={tecnico} bg="#fef08a" fg="#854d0e" />
          <Kpi label="Formação Inicial" value={fic} bg="#fed7aa" fg="#9a3412" />
          <Kpi label="Docente" value={docente} bg="#e5e7eb" fg="#1f2937" />
          <Kpi label="Manu." value={manutencao} bg="#93c5fd" fg="#1e3a8a" />
          <Kpi label="Corretivas em Aberto" value={corretivasAbertas} bg="#ddd6fe" fg="#5b21b6" />
          <Kpi label="Corretivas Finalizadas" value={corretivasFinalizadas} bg="#fde68a" fg="#854d0e" />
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
      </main>
    </div>
  );
}

function Kpi({ label, value, bg, fg }: { label: string; value: number; bg: string; fg: string }) {
  return (
    <div className="rounded-md border border-border p-3 text-center" style={{ backgroundColor: bg, color: fg }}>
      <p className="text-[10px] font-bold uppercase tracking-wide">{label}</p>
      <p className="text-3xl font-extrabold leading-none mt-1">{value}</p>
    </div>
  );
}
