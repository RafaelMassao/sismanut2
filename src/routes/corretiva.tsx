import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { Maquina, MachineType, AlertaCorretivo } from "@/lib/db/types";
import { sortMaquinas } from "@/lib/sortMaquinas";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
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
  DialogFooter,
} from "@/components/ui/dialog";
import { toast, Toaster } from "sonner";

export const Route = createFileRoute("/corretiva")({
  component: CorretivaPage,
});

const TIPO_LABEL: Record<MachineType, string> = {
  FF: "Fresadora Ferramenteira Vitor e Bueno",
  FU: "Furadeira Universal Kone KFU",
  FC: "Furadeira de Coluna Z5030",
};

interface AlertaRow extends AlertaCorretivo {
  maquinas?: { codigo: string; tipo: MachineType } | null;
  abertura?: { nome_completo: string } | null;
  fechamento?: { nome_completo: string } | null;
}

function formatDateTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function CorretivaPage() {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();

  const [maquinas, setMaquinas] = useState<Maquina[]>([]);
  const [alertas, setAlertas] = useState<AlertaRow[]>([]);
  const [carregando, setCarregando] = useState(false);

  // form abertura
  const [maquinaId, setMaquinaId] = useState("");
  const [numeroChamado, setNumeroChamado] = useState("");
  const [descricao, setDescricao] = useState("");
  const [salvando, setSalvando] = useState(false);

  // diálogo liberar
  const [liberar, setLiberar] = useState<AlertaRow | null>(null);
  const [obsReparo, setObsReparo] = useState("");
  const [liberando, setLiberando] = useState(false);

  // guards
  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/login" });
    else if (profile && profile.funcao !== "Docente" && profile.funcao !== "Instrutor" && profile.funcao !== "Admin") {
      toast.error("Apenas docentes e instrutores podem registrar alertas corretivos.");
      navigate({ to: "/" });
    }
  }, [user, profile, loading, navigate]);

  const fetchAlertas = useCallback(async () => {
    setCarregando(true);
    const { data } = await supabase
      .from("alertas_corretivos")
      .select(`
        *,
        maquinas(codigo, tipo),
        abertura:profiles!alertas_corretivos_usuario_abertura_id_fkey(nome_completo),
        fechamento:profiles!alertas_corretivos_usuario_fechamento_id_fkey(nome_completo)
      `)
      .order("data_abertura", { ascending: false })
      .limit(50);
    setAlertas((data as unknown as AlertaRow[]) ?? []);
    setCarregando(false);
  }, []);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: maq } = await supabase.from("maquinas").select("*").order("codigo");
      if (maq) setMaquinas(sortMaquinas(maq as Maquina[]));
    })();
    fetchAlertas();
  }, [user, fetchAlertas]);

  const maquinasComAlertaAberto = useMemo(() => {
    const set = new Set<string>();
    for (const a of alertas) if (a.status === "Em Aberto") set.add(a.maquina_id);
    return set;
  }, [alertas]);

  const maquinasAgrupadas = useMemo(() => {
    const out: Record<MachineType, Maquina[]> = { FF: [], FU: [], FC: [] };
    for (const m of maquinas) out[m.tipo].push(m);
    return out;
  }, [maquinas]);

  async function handleAbrir() {
    if (!user) return;
    if (!maquinaId) return toast.error("Selecione a máquina.");
    if (!descricao.trim()) return toast.error("Descreva o problema.");
    if (maquinasComAlertaAberto.has(maquinaId)) {
      return toast.error("Essa máquina já tem uma corretiva em aberto.");
    }
    setSalvando(true);
    const { error } = await supabase.from("alertas_corretivos").insert({
      usuario_abertura_id: user.id,
      maquina_id: maquinaId,
      numero_chamado: numeroChamado.trim() || null,
      descricao_problema: descricao.trim(),
      status: "Em Aberto",
    } as never);
    setSalvando(false);
    if (error) return toast.error("Erro ao abrir: " + error.message);
    toast.success("Alerta corretivo aberto. Máquina bloqueada para checklist.");
    setMaquinaId(""); setNumeroChamado(""); setDescricao("");
    fetchAlertas();
  }

  async function handleLiberar() {
    if (!liberar || !user) return;
    setLiberando(true);
    const { data, error } = await supabase
      .from("alertas_corretivos")
      .update({
        status: "Finalizada",
        data_finalizacao: new Date().toISOString(),
        usuario_fechamento_id: user.id,
        descricao_problema:
          (liberar.descricao_problema ?? "") +
          (obsReparo.trim() ? `\n\n[Reparo] ${obsReparo.trim()}` : ""),
      } as never)
      .eq("id", liberar.id)
      .select("id");
    setLiberando(false);
    if (error) return toast.error("Erro ao liberar: " + error.message);
    if (!data || data.length === 0) {
      return toast.error("Liberação não persistida. Verifique as permissões no Supabase.");
    }
    toast.success("Corretiva liberada. Máquina liberada para checklist.");
    setLiberar(null);
    setObsReparo("");
    fetchAlertas();
  }

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Carregando…</div>;
  }

  const abertos = alertas.filter((a) => a.status === "Em Aberto");
  const finalizados = alertas.filter((a) => a.status === "Finalizada");

  return (
    <div className="min-h-screen bg-white">
      <Toaster richColors position="top-right" />
      <header className="border-b-2 border-primary">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-primary">Alertas Corretivos</h1>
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

      <main className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        {/* Abrir nova corretiva */}
        <section className="rounded-lg border border-border p-6 bg-card space-y-4">
          <h2 className="text-lg font-semibold text-primary">Abrir alerta corretivo</h2>
          <div className="grid sm:grid-cols-2 gap-4">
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
                        const bloq = maquinasComAlertaAberto.has(m.id);
                        return (
                          <SelectItem key={m.id} value={m.id} disabled={bloq}>
                            {m.codigo}{bloq ? " (em corretiva)" : ""}
                          </SelectItem>
                        );
                      })}
                    </div>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium block mb-1">Nº do chamado (opcional)</label>
              <Input value={numeroChamado} onChange={(e) => setNumeroChamado(e.target.value)} placeholder="Ex: 123456" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium block mb-1">Descrição do problema *</label>
            <Textarea rows={3} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Descreva o defeito apresentado pela máquina" />
          </div>
          <div className="flex justify-end">
            <Button onClick={handleAbrir} disabled={salvando} className="btn-senai">
              {salvando ? "Salvando…" : "Abrir corretiva"}
            </Button>
          </div>
        </section>

        {/* Em aberto */}
        <section className="rounded-lg border border-border p-6 bg-card space-y-3">
          <h2 className="text-lg font-semibold text-primary">
            Corretivas em aberto ({abertos.length})
          </h2>
          {carregando ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : abertos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma máquina em corretiva no momento.</p>
          ) : (
            <ul className="divide-y divide-border">
              {abertos.map((a) => (
                <li key={a.id} className="py-3 flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold">{a.maquinas?.codigo ?? "—"}</span>
                      <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-800">
                        Em Aberto
                      </span>
                      {a.numero_chamado && (
                        <span className="text-xs text-muted-foreground">Chamado #{a.numero_chamado}</span>
                      )}
                    </div>
                    <p className="text-sm mt-1 whitespace-pre-wrap">{a.descricao_problema}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Aberto por {a.abertura?.nome_completo ?? "—"} em {formatDateTime(a.data_abertura)}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => { setLiberar(a); setObsReparo(""); }}>
                    Liberar
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Histórico */}
        <section className="rounded-lg border border-border p-6 bg-card space-y-3">
          <h2 className="text-lg font-semibold text-primary">
            Histórico (últimas {finalizados.length})
          </h2>
          {finalizados.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma corretiva finalizada ainda.</p>
          ) : (
            <ul className="divide-y divide-border">
              {finalizados.map((a) => (
                <li key={a.id} className="py-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold">{a.maquinas?.codigo ?? "—"}</span>
                    <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                      Finalizada
                    </span>
                    {a.numero_chamado && (
                      <span className="text-xs text-muted-foreground">Chamado #{a.numero_chamado}</span>
                    )}
                  </div>
                  <p className="text-sm mt-1 whitespace-pre-wrap">{a.descricao_problema}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Aberto: {formatDateTime(a.data_abertura)} · Liberado: {formatDateTime(a.data_finalizacao)} por {a.fechamento?.nome_completo ?? "—"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <Dialog open={!!liberar} onOpenChange={(o) => !o && setLiberar(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Liberar corretiva — {liberar?.maquinas?.codigo}</DialogTitle>
            <DialogDescription>
              Confirme a liberação da máquina. A observação do reparo (opcional) será anexada à descrição.
            </DialogDescription>
          </DialogHeader>
          <div>
            <label className="text-sm font-medium block mb-1">Observações do reparo</label>
            <Textarea rows={3} value={obsReparo} onChange={(e) => setObsReparo(e.target.value)} placeholder="Ex: troca de rolamento, ajuste de cabeçote…" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLiberar(null)}>Cancelar</Button>
            <Button onClick={handleLiberar} disabled={liberando} className="btn-senai">
              {liberando ? "Liberando…" : "Confirmar liberação"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
