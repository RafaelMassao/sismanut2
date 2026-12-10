import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback, useRef } from "react";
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
// O Realtime atualiza a tela rapidamente; o polling fica apenas como fallback.
// 60 s reduz drasticamente o tráfego quando o WebSocket não está disponível.
const TV_DATA_REFRESH_INTERVAL_MS = 60_000;

interface ManutRow extends ManutencaoAutonoma {
  profiles?: { nome_completo: string } | null;
}

interface AlertaRow extends AlertaCorretivo {
  profiles?: { nome_completo: string } | null;
}

// SP timezone-aware comparison usando a hora corrigida pelo offset do servidor.
// No Raspberry o relógio do SO pode estar com data errada (rede bloqueia NTP),
// então usamos `nowMs` (já corrigido) ao invés de Date.now()/new Date().
function ymdSP(ms: number): string {
  // en-CA gera YYYY-MM-DD diretamente
  return new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

function isToday(iso: string, nowMs: number): boolean {
  return ymdSP(new Date(iso).getTime()) === ymdSP(nowMs);
}

function daysSince(iso: string, nowMs: number): number {
  return Math.floor((nowMs - new Date(iso).getTime()) / (1000 * 60 * 60 * 24));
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

function formatMachineCode(codigo: string): string {
  const match = codigo.match(/^([A-Za-z]+-)(\d+)$/);
  if (!match) return codigo;
  return `${match[1]}${match[2].padStart(2, "0")}`;
}

function TvPage() {
  // Painel público (quiosque). Sem login — leitura via policies anon.

  const [maquinas, setMaquinas] = useState<Maquina[]>([]);
  const [manuts, setManuts] = useState<ManutRow[]>([]);

  const [alertas, setAlertas] = useState<AlertaRow[]>([]);
  const fetchingDataRef = useRef(false);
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
    // Impede sobreposição entre polling, Realtime e eventos de visibilidade.
    if (fetchingDataRef.current) return;
    fetchingDataRef.current = true;

    try {
      const [
        { data: maq, error: maqError },
        { data: m, error: mError },
        { data: ale, error: aleError },
      ] = await Promise.all([
        supabase.from("maquinas").select("id, codigo, tipo").order("codigo"),
        supabase
          .from("manutencoes_autonomas")
          .select("id, maquina_id, usuario_id, turno, data_hora, status_resultado, profiles(nome_completo)")
          .order("data_hora", { ascending: false })
          .limit(500),
        supabase
          .from("alertas_corretivos")
          .select("id, maquina_id, usuario_abertura_id, status, data_abertura, profiles:profiles!alertas_corretivos_usuario_abertura_id_fkey(nome_completo)")
          .eq("status", "Em Aberto"),
      ]);

      // Não apaga dados já carregados quando uma consulta falha. Isso é
      // importante no Raspberry/FullPageOS, onde oscilações de rede podem fazer
      // uma requisição isolada retornar erro enquanto a tela precisa permanecer
      // com o último estado conhecido até a próxima atualização automática.
      if (!maqError && maq) setMaquinas(sortMaquinas(maq as Maquina[]));
      if (!mError && m) setManuts(m as unknown as ManutRow[]);
      if (!aleError && ale) setAlertas(ale as unknown as AlertaRow[]);
    } finally {
      fetchingDataRef.current = false;
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // O Realtime do Supabase continua sendo a atualização principal, mas o modo
  // quiosque público usa usuário anon e algumas TVs/redes derrubam WebSocket.
  // Este polling curto mantém a atualização automática do painel sem depender
  // de login e sem reverter a abertura pública da rota /tv.
  useEffect(() => {
    const id = window.setInterval(fetchData, TV_DATA_REFRESH_INTERVAL_MS);

    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") void fetchData();
    };

    window.addEventListener("online", refreshIfVisible);
    document.addEventListener("visibilitychange", refreshIfVisible);

    return () => {
      window.clearInterval(id);
      window.removeEventListener("online", refreshIfVisible);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [fetchData]);

  // Watchdog: se em 30s não carregou nenhuma máquina, recarrega a página
  // (renova cache/sessão no Raspberry sem precisar de intervenção).
  useEffect(() => {
    if (maquinas.length > 0) return;
    const id = window.setTimeout(() => {
      if (maquinas.length === 0 && typeof window !== "undefined") {
        window.location.reload();
      }
    }, 30_000);
    return () => window.clearTimeout(id);
  }, [maquinas.length]);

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
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void fetchData();
      });
    return () => {
      supabase.removeChannel(ch);
    };
  }, [fetchData]);

  const logoutFromClock = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      /* noop */
    }
    try {
      localStorage.clear();
    } catch {
      /* noop */
    }
    window.location.href = "/login";
  }, []);

  const linhas = useMemo(() => {
    const nowMs = now.getTime();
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
      else if (daysSince(atual.data_hora, nowMs) >= 7) statusVisual = "Verificação Pendente";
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
          ? isToday(alertaAberto.data_abertura, nowMs)
          : atual
            ? isToday(atual.data_hora, nowMs)
            : false,
      };
    });
  }, [maquinas, manuts, alertas, now]);

  // Sem gate de auth — quiosque público.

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
                <div className="text-lg font-bold opacity-90">USINAGEM II</div>
              </div>
            </div>
            <button
              type="button"
              aria-label="Sair do painel TV"
              title=""
              className="block shrink-0 cursor-default select-none rounded bg-transparent p-0 text-right text-primary-foreground outline-none"
              onClick={logoutFromClock}
            >
              <span className="block text-3xl font-bold tabular-nums">
                {now.toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "America/Sao_Paulo",
                })}
              </span>
              <span className="block text-xs opacity-80">
                {now.toLocaleDateString("pt-BR", {
                  weekday: "long",
                  day: "2-digit",
                  month: "long",
                  timeZone: "America/Sao_Paulo",
                })}
              </span>
            </button>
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
                        {formatMachineCode(l.maquina.codigo)}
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
