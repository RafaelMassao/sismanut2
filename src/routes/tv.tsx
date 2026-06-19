import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { ManutencaoAutonoma, AlertaCorretivo, Maquina, StatusResultado } from "@/lib/db/types";
import { sortMaquinas } from "@/lib/sortMaquinas";
import senaiLogo from "@/assets/senai-logo.png";

export const Route = createFileRoute("/tv")({
  component: TvPage,
});

type StatusVisual = StatusResultado | "Verificação Pendente" | "Indicação de Manutenção";

const STATUS_BG: Record<StatusVisual, string> = {
  Liberada: "#16a34a",
  "Liberada com Pendência": "#eab308",
  "Verificação Pendente": "#9ca3af",
  "Indicação de Manutenção": "#7c3aed",
  "Não Liberada": "#dc2626",
};

const STATUS_TEXT: Record<StatusVisual, string> = {
  Liberada: "#ffffff",
  "Liberada com Pendência": "#1f2937",
  "Verificação Pendente": "#ffffff",
  "Indicação de Manutenção": "#ffffff",
  "Não Liberada": "#ffffff",
};

const TV_CLOCK_OFFSET_STORAGE_KEY = "senai-tv-clock-offset-ms";

interface ManutRow extends ManutencaoAutonoma {
  profiles?: { nome_completo: string } | null;
}

interface AlertaRow extends AlertaCorretivo {
  profiles?: { nome_completo: string } | null;
}

function isToday(iso: string): boolean {
  const d = new Date(iso);
  const n = new Date();
  return (
    d.getFullYear() === n.getFullYear() &&
    d.getMonth() === n.getMonth() &&
    d.getDate() === n.getDate()
  );
}

function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24));
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

function TvPage() {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();

  const doLogout = useCallback(async () => {
    await signOut();
    navigate({ to: "/login", replace: true });
  }, [signOut, navigate]);

  const handleSecretLogout = useCallback(async () => {
    if (window.confirm("Deseja sair e fazer login com outro usuário?")) {
      await doLogout();
    }
  }, [doLogout]);

  // Contador de cliques: 3 cliques rápidos no botão de sair = logout
  const [logoutTaps, setLogoutTaps] = useState(0);
  useEffect(() => {
    if (logoutTaps === 0) return;
    if (logoutTaps >= 3) {
      setLogoutTaps(0);
      void handleSecretLogout();
      return;
    }
    const t = window.setTimeout(() => setLogoutTaps(0), 1200);
    return () => window.clearTimeout(t);
  }, [logoutTaps, handleSecretLogout]);

  // Atalho de teclado: Ctrl+Alt+L (útil se conectar teclado USB no Raspberry)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.altKey && (e.key === "l" || e.key === "L")) {
        e.preventDefault();
        void handleSecretLogout();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleSecretLogout]);

  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/login", replace: true });
  }, [user, loading, navigate]);

  const [maquinas, setMaquinas] = useState<Maquina[]>([]);
  const [manuts, setManuts] = useState<ManutRow[]>([]);
  const [alertas, setAlertas] = useState<AlertaRow[]>([]);
  // Offset (ms) entre o relógio do dispositivo e a hora real da internet.
  // Em Smart TVs o relógio do SO costuma estar errado/em UTC; sincronizamos
  // periodicamente com um servidor de hora pra não exibir horário incorreto.
  const [clockOffset, setClockOffset] = useState(() => {
    if (typeof window === "undefined") return 0;
    const cached = window.localStorage.getItem(TV_CLOCK_OFFSET_STORAGE_KEY);
    const parsed = cached ? Number(cached) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  });
  const [now, setNow] = useState(() => new Date(Date.now() + clockOffset));

  useEffect(() => {
    let cancelled = false;

    const sync = async () => {
      // Usa a própria rota /tv como fonte de hora. Se a TV consegue abrir o
      // painel, ela também consegue consultar este mesmo endereço; por ser
      // same-origin, o navegador permite ler o header `Date` da resposta.
      try {
        const localBefore = Date.now();
        const res = await fetch(`${window.location.pathname}?__time_sync=${localBefore}`, {
          method: "HEAD",
          cache: "no-store",
        });
        const localAfter = Date.now();
        if (!res.ok) return;

        const serverDate = res.headers.get("date");
        const serverMs = serverDate ? Date.parse(serverDate) : Number.NaN;
        if (!Number.isNaN(serverMs) && !cancelled) {
          const estimatedLocalAtResponse = localBefore + (localAfter - localBefore) / 2;
          const nextOffset = serverMs - estimatedLocalAtResponse;
          setClockOffset(nextOffset);
          window.localStorage.setItem(TV_CLOCK_OFFSET_STORAGE_KEY, String(nextOffset));
        }
      } catch {
        // Sem rede no momento — mantém o offset anterior
      }
    };
    sync();
    const id = setInterval(sync, 15 * 60 * 1000); // re-sincroniza a cada 15 min
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const fetchData = useCallback(async () => {
    if (!user) return;
    const [{ data: maq }, { data: m }, { data: ale }] = await Promise.all([
      supabase.from("maquinas").select("*").order("codigo"),
      supabase
        .from("manutencoes_autonomas")
        .select("*, profiles(nome_completo)")
        .order("data_hora", { ascending: false })
        .limit(2000),
      supabase
        .from("alertas_corretivos")
        .select("*, profiles:usuario_abertura_id(nome_completo)")
        .eq("status", "Em Aberto"),
    ]);
    setMaquinas(sortMaquinas((maq as Maquina[]) ?? []));
    setManuts((m as unknown as ManutRow[]) ?? []);
    setAlertas((ale as unknown as AlertaRow[]) ?? []);
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date(Date.now() + clockOffset)), 30_000);
    return () => clearInterval(id);
  }, [clockOffset]);

  // Atualiza imediatamente quando o offset muda (ex: após sincronizar)
  useEffect(() => {
    setNow(new Date(Date.now() + clockOffset));
  }, [clockOffset]);

  // Mantém a TV/monitor acordado: Screen Wake Lock API (Chrome/Edge/webOS recentes)
  useEffect(() => {
    let wakeLock: WakeLockSentinel | null = null;
    let cancelled = false;

    const request = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinel> };
        };
        if (nav.wakeLock?.request) {
          wakeLock = await nav.wakeLock.request("screen");
        }
      } catch {
        // Ignora — alguns navegadores/TVs não suportam
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible" && !cancelled) request();
    };

    request();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      wakeLock?.release().catch(() => {});
    };
  }, []);

  // Fallback para Smart TVs (LG/webOS, Samsung/Tizen) que ignoram Wake Lock:
  // movimento contínuo invisível na DOM faz a TV considerar que há atividade.
  const [keepAliveTick, setKeepAliveTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setKeepAliveTick((t) => (t + 1) % 1000), 20_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel("painel-tv")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "manutencoes_autonomas" },
        () => fetchData(),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "alertas_corretivos" }, () =>
        fetchData(),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "maquinas" }, () =>
        fetchData(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user, fetchData]);

  const linhas = useMemo(() => {
    const corretivasPorMaquina = new Map<string, AlertaRow>();
    for (const a of alertas) {
      const existente = corretivasPorMaquina.get(a.maquina_id);
      if (
        !existente ||
        new Date(a.data_abertura).getTime() > new Date(existente.data_abertura).getTime()
      ) {
        corretivasPorMaquina.set(a.maquina_id, a);
      }
    }
    return maquinas.map((m) => {
      const itens = manuts
        .filter((x) => x.maquina_id === m.id)
        .sort((a, b) => new Date(b.data_hora).getTime() - new Date(a.data_hora).getTime());
      const atual = itens[0];
      const ant1 = itens[1];
      const ant2 = itens[2];
      const alertaAberto = corretivasPorMaquina.get(m.id);

      let statusVisual: StatusVisual;
      if (alertaAberto) statusVisual = "Indicação de Manutenção";
      else if (!atual) statusVisual = "Verificação Pendente";
      else if (daysSince(atual.data_hora) >= 7) statusVisual = "Verificação Pendente";
      else statusVisual = atual.status_resultado;

      const ultimaData = alertaAberto ? alertaAberto.data_abertura : (atual?.data_hora ?? null);
      const verificador = alertaAberto
        ? (alertaAberto.profiles?.nome_completo ?? "—")
        : (atual?.profiles?.nome_completo ?? "—");

      return {
        maquina: m,
        turnoAtual: atual?.status_resultado ?? null,
        turno1: ant1?.status_resultado ?? null,
        turno2: ant2?.status_resultado ?? null,
        ultimaData,
        verificador,
        statusVisual,
        hoje: alertaAberto
          ? isToday(alertaAberto.data_abertura)
          : atual
            ? isToday(atual.data_hora)
            : false,
      };
    });
  }, [maquinas, manuts, alertas]);

  if (loading || !user) {
    return (
      <div className="fixed inset-0 bg-black text-white flex items-center justify-center text-2xl">
        Carregando…
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black overflow-hidden">
      {/* Pixel invisível que se move periodicamente — sinaliza atividade para Smart TVs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-0 h-px w-px bg-black opacity-0"
        style={{ transform: `translate(${keepAliveTick % 2}px, ${keepAliveTick % 2}px)` }}
      />
      <div className="w-full h-full flex items-center justify-center">
        <div
          className="bg-white text-black flex flex-col"
          style={{
            aspectRatio: "16 / 9",
            width: "100%",
            height: "100%",
            maxWidth: "calc(100vh * 16 / 9)",
            maxHeight: "calc(100vw * 9 / 16)",
          }}
        >
          <header className="relative flex items-center justify-between px-6 py-3 bg-primary text-primary-foreground gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <img
                src={senaiLogo}
                alt="SENAI"
                className="h-12 w-auto shrink-0 bg-white rounded px-2 py-1"
              />
              <div className="min-w-0">
                <div className="text-2xl font-black tracking-wide truncate">
                  PAINEL OPERACIONAL DE VERIFICAÇÕES DIÁRIAS — ESCOLA SENAI "ÍTALO BOLOGNA"
                </div>
                <div className="text-lg font-bold opacity-90">USINAGEM 1</div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold tabular-nums">
                {now.toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "America/Sao_Paulo",
                })}
              </div>
              <div className="text-xs opacity-80">
                {now.toLocaleDateString("pt-BR", {
                  weekday: "long",
                  day: "2-digit",
                  month: "long",
                  timeZone: "America/Sao_Paulo",
                })}
              </div>
              <button
                type="button"
                onClick={() => setLogoutTaps((n) => n + 1)}
                aria-label="Sair (3 cliques)"
                title="Clique 3x para sair"
                className="absolute top-1 right-1 h-8 w-8 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/30 text-white text-xs font-bold transition-colors"
              >
                {logoutTaps > 0 ? `${logoutTaps}/3` : "⏻"}
              </button>

            </div>
          </header>

          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full text-sm table-fixed border-collapse">
              <thead className="bg-muted sticky top-0">
                <tr>
                  <Th className="w-[16%]">Máquina</Th>
                  <Th className="w-[11%]">Turno -2</Th>
                  <Th className="w-[11%]">Turno -1</Th>
                  <Th className="w-[11%]">Turno Atual</Th>
                  <Th className="w-[14%]">Última</Th>
                  <Th className="w-[19%]">Status Atual</Th>
                  <Th className="w-[18%]">Verificador</Th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => (
                  <tr
                    key={l.maquina.id}
                    className="border-t border-border"
                    style={l.hoje ? { backgroundColor: "rgba(59,130,246,0.10)" } : undefined}
                  >
                    <td className="px-2 py-1 font-bold text-base text-center">
                      <span className="relative inline-block">
                        {l.maquina.codigo}
                        {l.hoje && (
                          <span
                            className="pointer-events-none absolute left-full top-1/2 ml-1.5 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-blue-600"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                    </td>
                    <StatusCell value={l.turno2} />
                    <StatusCell value={l.turno1} />
                    <StatusCell value={l.turnoAtual} />
                    <td className="px-2 py-1 whitespace-nowrap font-bold text-base text-center">
                      {l.ultimaData ? formatDateTime(l.ultimaData) : "—"}
                    </td>
                    <td className="px-2 py-1 text-center">
                      <span
                        className="inline-block px-2 py-0.5 rounded text-sm font-black tracking-wide"
                        style={{
                          backgroundColor: STATUS_BG[l.statusVisual],
                          color: STATUS_TEXT[l.statusVisual],
                        }}
                      >
                        {l.statusVisual.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-2 py-1 truncate font-bold text-base text-center">
                      {l.verificador}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function Th({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <th
      className={`px-3 py-2 text-center text-xs uppercase tracking-wider text-muted-foreground font-bold ${className ?? ""}`}
    >
      {children}
    </th>
  );
}

function StatusCell({ value }: { value: StatusResultado | null }) {
  if (!value) return <td className="px-3 py-2 text-muted-foreground text-center">—</td>;
  return (
    <td className="px-3 py-2 text-center">
      <span
        className="inline-block px-2 py-0.5 rounded text-xs font-bold"
        style={{ backgroundColor: STATUS_BG[value], color: STATUS_TEXT[value] }}
      >
        {value.toUpperCase()}
      </span>
    </td>
  );
}
