import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { Maquina, MachineType, Turno, ManutencaoAutonoma } from "@/lib/db/types";
import {
  CHECKLISTS,
  calcularStatus,
  labelResposta,
  type RespostaItem,
} from "@/lib/checklists";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast, Toaster } from "sonner";

export const Route = createFileRoute("/manutencao")({
  component: ManutencaoPage,
});

const TURNOS: Turno[] = ["Manhã", "Tarde", "Noite", "Integral"];
const TIPO_LABEL: Record<MachineType, string> = {
  TM: "Torno Mecânico",
  RC: "Retífica Cilíndrica",
  ME: "Máquina de Eletroerosão",
};

interface HistoricoRow extends ManutencaoAutonoma {
  maquinas?: { codigo: string; tipo: MachineType } | null;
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
  const [historico, setHistorico] = useState<HistoricoRow[]>([]);

  // ----- guards -----
  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  // ----- load maquinas + histórico -----
  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: maq } = await supabase.from("maquinas").select("*").order("codigo");
      if (maq) setMaquinas(maq as Maquina[]);

      const { data: hist } = await supabase
        .from("manutencoes_autonomas")
        .select("*, maquinas(codigo, tipo)")
        .eq("usuario_id", user.id)
        .order("data_hora", { ascending: false })
        .limit(20);
      if (hist) setHistorico(hist as unknown as HistoricoRow[]);
    })();
  }, [user]);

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

  // reset checklist quando muda a máquina
  useEffect(() => {
    setRespostas({});
    setObservacoes({});
  }, [maquinaId]);

  const maquinasAgrupadas = useMemo(() => {
    const out: Record<MachineType, Maquina[]> = { TM: [], RC: [], ME: [] };
    for (const m of maquinas) out[m.tipo].push(m);
    return out;
  }, [maquinas]);

  async function handleSalvar() {
    if (!user || !profile) return;
    if (!maquinaId) return toast.error("Selecione a máquina.");
    if (!turno) return toast.error("Selecione o turno.");
    if (!checklist || !tipo) return;
    const faltando = checklist.itens.filter((it) => !respostas[it.id]);
    if (faltando.length > 0) {
      return toast.error(`Responda todos os ${checklist.itens.length} itens do checklist (${faltando.length} pendente${faltando.length > 1 ? "s" : ""}).`);
    }

    setSalvando(true);
    const status = calcularStatus(tipo, respostas);
    const { error } = await supabase.from("manutencoes_autonomas").insert({
      usuario_id: user.id,
      maquina_id: maquinaId,
      turno: turno as Turno,
      status_resultado: status,
      respostas_json: { itens: respostas, observacoes },
      observacoes: obsGeral || null,
    } as never);
    setSalvando(false);

    if (error) {
      toast.error("Erro ao salvar: " + error.message);
      return;
    }
    toast.success(`Manutenção registrada: ${status}`);

    // reset
    setRespostas({});
    setObservacoes({});
    setObsGeral("");
    setTurno("");
    setMaquinaId("");

    // refetch histórico
    const { data: hist } = await supabase
      .from("manutencoes_autonomas")
      .select("*, maquinas(codigo, tipo)")
      .eq("usuario_id", user.id)
      .order("data_hora", { ascending: false })
      .limit(20);
    if (hist) setHistorico(hist as unknown as HistoricoRow[]);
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
          <div className="flex gap-2">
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
                  {(["TM", "RC", "ME"] as MachineType[]).map((tp) => (
                    <div key={tp}>
                      <div className="px-2 py-1 text-xs font-semibold text-muted-foreground uppercase">
                        {tp} — {TIPO_LABEL[tp]}
                      </div>
                      {maquinasAgrupadas[tp].map((m) => (
                        <SelectItem key={m.id} value={m.id}>{m.codigo}</SelectItem>
                      ))}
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

            {(["LUBRIFICAÇÃO", "SEGURANÇA"] as const).map((cat) => {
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

            <div className="flex justify-end">
              <Button onClick={handleSalvar} disabled={salvando} className="btn-senai">
                {salvando ? "Salvando…" : "Salvar manutenção"}
              </Button>
            </div>
          </section>
        )}

        {!checklist && (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-muted-foreground">
            Selecione uma máquina para carregar o checklist.
          </div>
        )}

        {/* Histórico */}
        <section className="rounded-lg border border-border p-6 bg-card">
          <h2 className="text-lg font-semibold text-primary mb-4">
            Histórico de manutenções (suas últimas {historico.length})
          </h2>
          {historico.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma manutenção registrada ainda.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-border">
                    <th className="py-2 pr-3">Data</th>
                    <th className="py-2 pr-3">Máquina</th>
                    <th className="py-2 pr-3">Turno</th>
                    <th className="py-2 pr-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {historico.map((h) => (
                    <tr key={h.id} className="border-b border-border/40">
                      <td className="py-2 pr-3">
                        {new Date(h.data_hora).toLocaleString("pt-BR")}
                      </td>
                      <td className="py-2 pr-3 font-medium">{h.maquinas?.codigo ?? "—"}</td>
                      <td className="py-2 pr-3">{h.turno}</td>
                      <td className="py-2 pr-3">
                        <span
                          className={
                            "px-2 py-0.5 rounded text-xs font-medium " +
                            (h.status_resultado === "Liberada"
                              ? "bg-green-100 text-green-800"
                              : h.status_resultado === "Liberada com Pendência"
                              ? "bg-yellow-100 text-yellow-800"
                              : "bg-red-100 text-red-800")
                          }
                        >
                          {h.status_resultado}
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
