import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { Maquina, MachineType, Turno, ManutencaoAutonoma } from "@/lib/db/types";
import { sortMaquinas } from "@/lib/sortMaquinas";
import {
  CHECKLISTS,
  calcularStatus,
  labelResposta,
  type RespostaItem,
  type RespostasPayload,
} from "@/lib/checklists";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { History, Pencil } from "lucide-react";
import { toast, Toaster } from "sonner";

export const Route = createFileRoute("/manutencao")({
  component: ManutencaoPage,
});

const TURNOS: Turno[] = ["Manhã", "Tarde", "Noite", "Integral"];
const TIPO_LABEL: Record<MachineType, string> = {
  FF: "Fresadora Ferramenteira Vitor e Bueno",
  FU: "Furadeira Universal Kone KFU",
  FC: "Furadeira de Coluna Z5030",
};

interface ManutencaoRow extends ManutencaoAutonoma {
  maquinas?: { codigo: string; tipo: MachineType } | null;
}

function startOfTodayISO() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

function ManutencaoPage() {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();

  const [maquinas, setMaquinas] = useState<Maquina[]>([]);
  const [maquinaId, setMaquinaId] = useState<string>("");
  const [turno, setTurno] = useState<Turno | "">("");
  const [respostas, setRespostas] = useState<Record<string, RespostaItem>>({});
  const [observacoes, setObservacoes] = useState<Record<string, string>>({});
  const [obsGeral, setObsGeral] = useState("");
  const [salvando, setSalvando] = useState(false);

  // edição
  const [editandoId, setEditandoId] = useState<string | null>(null);

  // diálogo de hoje
  const [hojeOpen, setHojeOpen] = useState(false);
  const [hoje, setHoje] = useState<ManutencaoRow[]>([]);
  const [hojeLoading, setHojeLoading] = useState(false);

  // ----- guards -----
  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  // ----- carregar máquinas + máquinas bloqueadas por corretiva -----
  const [bloqueadas, setBloqueadas] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!user) return;
    (async () => {
      const [maqRes, alertRes] = await Promise.all([
        supabase.from("maquinas").select("*").order("codigo"),
        supabase.from("alertas_corretivos").select("maquina_id").eq("status", "Em Aberto"),
      ]);
      if (maqRes.data) setMaquinas(sortMaquinas(maqRes.data as Maquina[]));
      if (alertRes.data) {
        setBloqueadas(new Set((alertRes.data as { maquina_id: string }[]).map((r) => r.maquina_id)));
      }
    })();
  }, [user]);

  const fetchHoje = useCallback(async () => {
    if (!user) return;
    setHojeLoading(true);
    const { data } = await supabase
      .from("manutencoes_autonomas")
      .select("*, maquinas(codigo, tipo)")
      .eq("usuario_id", user.id)
      .gte("data_hora", startOfTodayISO())
      .order("data_hora", { ascending: false });
    setHoje((data as unknown as ManutencaoRow[]) ?? []);
    setHojeLoading(false);
  }, [user]);

  useEffect(() => {
    if (hojeOpen) fetchHoje();
  }, [hojeOpen, fetchHoje]);

  const maquinaSelecionada = useMemo(
    () => maquinas.find((m) => m.id === maquinaId) ?? null,
    [maquinas, maquinaId]
  );
  const tipo = maquinaSelecionada?.tipo;
  const checklist = tipo ? CHECKLISTS[tipo] : null;

  const statusPreview = useMemo(() => {
    if (!tipo || !checklist) return null;
    const todasRespondidas = checklist.itens.every((it) => respostas[it.id]);
    if (!todasRespondidas) return null;
    return calcularStatus(tipo, respostas);
  }, [tipo, checklist, respostas]);

  // resetar checklist se a máquina mudou e não estamos editando
  useEffect(() => {
    if (editandoId) return;
    setRespostas({});
    setObservacoes({});
  }, [maquinaId, editandoId]);

  const maquinasAgrupadas = useMemo(() => {
    const out: Record<MachineType, Maquina[]> = { FF: [], FU: [], FC: [] };
    for (const m of maquinas) out[m.tipo].push(m);
    return out;
  }, [maquinas]);

  function resetForm() {
    setEditandoId(null);
    setMaquinaId("");
    setTurno("");
    setRespostas({});
    setObservacoes({});
    setObsGeral("");
  }

  function carregarParaEdicao(row: ManutencaoRow) {
    const payload = (row.respostas_json as unknown as RespostasPayload) ?? { itens: {}, observacoes: {} };
    setEditandoId(row.id);
    setMaquinaId(row.maquina_id);
    setTurno(row.turno);
    setRespostas(payload.itens ?? {});
    setObservacoes(payload.observacoes ?? {});
    setObsGeral(row.observacoes ?? "");
    setHojeOpen(false);
    toast.info("Manutenção carregada para correção.");
  }

  async function handleSalvar() {
    if (!user || !profile) return;
    if (!maquinaId) return toast.error("Selecione a máquina.");
    if (!turno) return toast.error("Selecione o turno.");
    if (!checklist || !tipo) return;
    const faltando = checklist.itens.filter((it) => !respostas[it.id]);
    if (faltando.length > 0) {
      return toast.error(
        `Responda todos os ${checklist.itens.length} itens (${faltando.length} pendente${faltando.length > 1 ? "s" : ""}).`
      );
    }

    setSalvando(true);
    const status = calcularStatus(tipo, respostas);
    const payload = {
      maquina_id: maquinaId,
      turno: turno as Turno,
      status_resultado: status,
      respostas_json: { itens: respostas, observacoes },
      observacoes: obsGeral || null,
    };

    if (editandoId) {
      const { data, error } = await supabase
        .from("manutencoes_autonomas")
        .update(payload as never)
        .eq("id", editandoId)
        .eq("usuario_id", user.id)
        .select("id");
      setSalvando(false);
      if (error) {
        toast.error("Erro ao salvar: " + error.message);
        return;
      }
      if (!data || data.length === 0) {
        toast.error(
          "A correção não foi salva. Rode o SQL sql-setup/00003_allow_update_manutencao.sql no Supabase para liberar a edição."
        );
        return;
      }
      toast.success(`Manutenção corrigida: ${status}`);
    } else {
      const { error } = await supabase
        .from("manutencoes_autonomas")
        .insert({ usuario_id: user.id, ...payload } as never);
      setSalvando(false);
      if (error) {
        toast.error("Erro ao salvar: " + error.message);
        return;
      }
      toast.success(`Manutenção registrada: ${status}`);
    }
    resetForm();
  }

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Carregando…</div>;
  }

  return (
    <div className="min-h-screen bg-white">
      <Toaster richColors position="top-right" />
      <header className="border-b-2 border-primary">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-primary">Manutenção Autônoma</h1>
            <p className="text-sm text-muted-foreground">
              {profile?.nome_completo} · {profile?.ni_matricula} · {profile?.funcao}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <Dialog open={hojeOpen} onOpenChange={setHojeOpen}>
              <DialogTrigger asChild>
                <button
                  title="Minhas manutenções de hoje"
                  aria-label="Minhas manutenções de hoje"
                  className="p-2 rounded-md text-muted-foreground hover:text-primary hover:bg-muted transition"
                >
                  <History className="h-5 w-5" />
                </button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Minhas manutenções de hoje</DialogTitle>
                  <DialogDescription>
                    Clique em uma manutenção para corrigi-la. Apenas registros do dia corrente são exibidos.
                  </DialogDescription>
                </DialogHeader>
                {hojeLoading ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">Carregando…</p>
                ) : hoje.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">
                    Você ainda não registrou nenhuma manutenção hoje.
                  </p>
                ) : (
                  <ul className="divide-y divide-border max-h-[60vh] overflow-y-auto">
                    {hoje.map((h) => (
                      <li key={h.id}>
                        <button
                          type="button"
                          onClick={() => carregarParaEdicao(h)}
                          className="w-full text-left py-3 px-2 hover:bg-muted rounded transition flex items-center gap-3"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold">{h.maquinas?.codigo ?? "—"}</span>
                              <span className="text-xs text-muted-foreground">· {h.turno}</span>
                              <span className="text-xs text-muted-foreground">
                                · {new Date(h.data_hora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                              </span>
                            </div>
                            <div className="mt-1">
                              <span
                                className={
                                  "inline-block px-2 py-0.5 rounded text-xs font-medium " +
                                  (h.status_resultado === "Liberada"
                                    ? "bg-green-100 text-green-800"
                                    : h.status_resultado === "Liberada com Pendência"
                                    ? "bg-yellow-100 text-yellow-800"
                                    : "bg-red-100 text-red-800")
                                }
                              >
                                {h.status_resultado}
                              </span>
                            </div>
                          </div>
                          <Pencil className="h-4 w-4 text-muted-foreground shrink-0" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </DialogContent>
            </Dialog>
            <Link to="/" className="btn-senai">Início</Link>
            <button
              onClick={() => signOut().then(() => navigate({ to: "/login" }))}
              className="px-4 py-2 rounded-md border border-border hover:bg-muted text-sm"
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        {editandoId && (
          <div className="rounded-md bg-blue-50 border border-blue-300 text-blue-900 px-4 py-3 text-sm flex items-center justify-between">
            <span>Você está corrigindo uma manutenção já registrada hoje.</span>
            <button onClick={resetForm} className="underline font-medium">
              Cancelar correção
            </button>
          </div>
        )}

        {/* Identificação */}
        <section className="rounded-lg border border-border p-6 bg-card space-y-4">
          <h2 className="text-lg font-semibold text-primary">1. Identificação</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium block mb-1">Turno *</label>
              <Select value={turno} onValueChange={(v) => setTurno(v as Turno)}>
                <SelectTrigger><SelectValue placeholder="Selecione o turno" /></SelectTrigger>
                <SelectContent>
                  {TURNOS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium block mb-1">Máquina *</label>
              <Select value={maquinaId} onValueChange={setMaquinaId}>
                <SelectTrigger><SelectValue placeholder="Selecione a máquina" /></SelectTrigger>
                <SelectContent>
                  {(["FF", "FU", "FC"] as MachineType[]).map((tp) => (
                    <div key={tp}>
                      <div className="px-2 py-1 text-xs font-semibold text-muted-foreground uppercase">
                        {tp} — {TIPO_LABEL[tp]}
                      </div>
                      {maquinasAgrupadas[tp].map((m) => {
                        const bloq = bloqueadas.has(m.id);
                        return (
                          <SelectItem key={m.id} value={m.id} disabled={bloq}>
                            {m.codigo}{bloq ? " — em corretiva" : ""}
                          </SelectItem>
                        );
                      })}
                    </div>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">Nome:</span>{" "}
              <span className="font-medium">{profile?.nome_completo}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Nº de Identificação:</span>{" "}
              <span className="font-medium">{profile?.ni_matricula}</span>
            </div>
            <div className="sm:col-span-2">
              <span className="text-muted-foreground">Turma / Função:</span>{" "}
              <span className="font-medium">{profile?.funcao}</span>
            </div>
          </div>
        </section>

        {/* Checklist */}
        {checklist && tipo && (
          <section className="rounded-lg border border-border p-6 bg-card space-y-6">
            <h2 className="text-lg font-semibold text-primary">
              2. Checklist {tipo} — {TIPO_LABEL[tipo]}
            </h2>

            {(["MANUTENÇÃO", "SEGURANÇA", "FERRAMENTAS"] as const).map((cat) => {
              const itensCat = checklist.itens.filter((i) => i.categoria === cat);
              if (itensCat.length === 0) return null;
              const obsCat = checklist.observacoes.find((o) => o.categoria === cat);
              return (
                <div key={cat} className="space-y-3">
                  <h3 className="text-sm font-bold uppercase tracking-wide text-primary/80">
                    {cat}
                  </h3>
                  <ul className="space-y-2">
                    {itensCat.map((it) => {
                      const v = respostas[it.id];
                      return (
                        <li key={it.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded border border-border/60">
                          <span className="text-sm">
                            <span className="font-medium">{it.numero}.</span> {it.pergunta}
                          </span>
                          <div className="flex gap-2 shrink-0">
                            {(["OK", "NOK"] as RespostaItem[]).map((opt) => {
                              const active = v === opt;
                              const isOk = opt === "OK";
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => setRespostas((p) => ({ ...p, [it.id]: opt }))}
                                  className={
                                    "px-3 py-1.5 rounded text-xs font-medium border transition " +
                                    (active
                                      ? isOk
                                        ? "bg-green-600 text-white border-green-600"
                                        : "bg-red-600 text-white border-red-600"
                                      : "bg-white text-foreground border-border hover:bg-muted")
                                  }
                                >
                                  {labelResposta(cat, opt)}
                                </button>
                              );
                            })}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  {obsCat && (
                    <div>
                      <label className="text-sm font-medium block mb-1">{obsCat.rotulo}</label>
                      <Textarea
                        rows={2}
                        value={observacoes[obsCat.id] ?? ""}
                        onChange={(e) =>
                          setObservacoes((p) => ({ ...p, [obsCat.id]: e.target.value }))
                        }
                        placeholder="Opcional"
                      />
                    </div>
                  )}
                </div>
              );
            })}

            <div>
              <label className="text-sm font-medium block mb-1">Observações gerais</label>
              <Textarea
                rows={2}
                value={obsGeral}
                onChange={(e) => setObsGeral(e.target.value)}
                placeholder="Opcional"
              />
            </div>

            {statusPreview && (
              <div
                className={
                  "rounded-md px-4 py-3 text-sm font-medium " +
                  (statusPreview === "Liberada"
                    ? "bg-green-50 text-green-800 border border-green-300"
                    : statusPreview === "Liberada com Pendência"
                    ? "bg-yellow-50 text-yellow-800 border border-yellow-300"
                    : "bg-red-50 text-red-800 border border-red-300")
                }
              >
                Status calculado: <strong>{statusPreview}</strong>
              </div>
            )}

            <div className="flex justify-end gap-2">
              {editandoId && (
                <Button variant="outline" onClick={resetForm}>
                  Cancelar
                </Button>
              )}
              <Button onClick={handleSalvar} disabled={salvando} className="btn-senai">
                {salvando ? "Salvando…" : editandoId ? "Salvar correção" : "Salvar manutenção"}
              </Button>
            </div>
          </section>
        )}

        {!checklist && (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-muted-foreground">
            Selecione uma máquina para carregar o checklist.
          </div>
        )}
      </main>
    </div>
  );
}
