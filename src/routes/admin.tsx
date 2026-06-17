import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { Funcao, Profile } from "@/lib/db/types";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast, Toaster } from "sonner";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
});

const FUNCOES: Funcao[] = [
  "Aprendizagem",
  "Técnico",
  "FIC",
  "Docente",
  "Manutenção Predial",
  "Gestão",
  "Admin",
  "TV",
];

function AdminPage() {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<"todos" | Funcao>("todos");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNome, setEditNome] = useState("");

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
    if (!loading && profile && profile.funcao !== "Admin") {
      navigate({ to: "/" });
    }
  }, [user, profile, loading, navigate]);

  const fetchProfiles = async () => {
    setBusy(true);
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });
    setBusy(false);
    if (error) {
      toast.error("Erro ao carregar usuários: " + error.message);
      return;
    }
    setProfiles((data as Profile[]) ?? []);
  };

  useEffect(() => {
    if (profile?.funcao === "Admin") fetchProfiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.funcao]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return profiles.filter((p) => {
      if (filtro !== "todos" && p.funcao !== filtro) return false;
      if (!term) return true;
      return (
        p.nome_completo.toLowerCase().includes(term) ||
        p.ni_matricula.toLowerCase().includes(term)
      );
    });
  }, [profiles, q, filtro]);

  const handleChangeFuncao = async (id: string, novaFuncao: Funcao) => {
    setSavingId(id);
    const { error } = await supabase
      .from("profiles")
      .update({ funcao: novaFuncao } as never)
      .eq("id", id);
    setSavingId(null);
    if (error) {
      toast.error("Falha ao atualizar: " + error.message);
      return;
    }
    setProfiles((prev) =>
      prev.map((p) => (p.id === id ? { ...p, funcao: novaFuncao } : p)),
    );
    toast.success("Função atualizada");
  };

  const startEdit = (p: Profile) => {
    setEditingId(p.id);
    setEditNome(p.nome_completo);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditNome("");
  };

  const saveNome = async (id: string) => {
    const nome = editNome.trim();
    if (!nome) {
      toast.error("Nome não pode ficar vazio");
      return;
    }
    setSavingId(id);
    const { error } = await supabase
      .from("profiles")
      .update({ nome_completo: nome } as never)
      .eq("id", id);
    setSavingId(null);
    if (error) {
      toast.error("Falha ao atualizar nome: " + error.message);
      return;
    }
    setProfiles((prev) =>
      prev.map((p) => (p.id === id ? { ...p, nome_completo: nome } : p)),
    );
    toast.success("Nome atualizado");
    cancelEdit();
  };

  const handleDelete = async (p: Profile) => {
    if (p.id === profile?.id) {
      toast.error("Você não pode excluir sua própria conta");
      return;
    }
    if (!window.confirm(`Excluir o usuário "${p.nome_completo}" (${p.ni_matricula})? Esta ação não pode ser desfeita.`)) return;
    setSavingId(p.id);
    const { error } = await supabase.from("profiles").delete().eq("id", p.id);
    setSavingId(null);
    if (error) {
      toast.error("Falha ao excluir: " + error.message);
      return;
    }
    setProfiles((prev) => prev.filter((x) => x.id !== p.id));
    toast.success("Usuário excluído");
  };

  if (loading || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white p-4 md:p-8">
      <Toaster richColors position="top-right" />
      <div className="max-w-6xl mx-auto">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b-2 border-primary pb-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-primary">Painel Admin</h1>
            <p className="text-sm text-muted-foreground">
              {profile.nome_completo} — Super Usuário
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => signOut().then(() => navigate({ to: "/login" }))}
            >
              Sair
            </Button>
          </div>
        </header>

        <section className="mb-4 flex flex-col md:flex-row gap-3">
          <Input
            placeholder="Buscar por nome ou matrícula..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="md:max-w-sm"
          />
          <Select
            value={filtro}
            onValueChange={(v) => setFiltro(v as "todos" | Funcao)}
          >
            <SelectTrigger className="md:w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todas as funções</SelectItem>
              {FUNCOES.map((f) => (
                <SelectItem key={f} value={f}>
                  {f}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={fetchProfiles} disabled={busy}>
            {busy ? "Atualizando..." : "Atualizar"}
          </Button>
        </section>

        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Matrícula / NI</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Função</TableHead>
                <TableHead>Cadastro</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    {busy ? "Carregando..." : "Nenhum usuário encontrado."}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((p) => {
                  const isSelf = p.id === profile.id;
                  const isEditing = editingId === p.id;
                  return (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono">{p.ni_matricula}</TableCell>
                    <TableCell>
                      {isEditing ? (
                        <Input
                          value={editNome}
                          onChange={(e) => setEditNome(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") saveNome(p.id);
                            if (e.key === "Escape") cancelEdit();
                          }}
                          autoFocus
                          className="h-8"
                        />
                      ) : (
                        p.nome_completo
                      )}
                    </TableCell>
                    <TableCell>
                      <Select
                        value={p.funcao}
                        onValueChange={(v) => handleChangeFuncao(p.id, v as Funcao)}
                        disabled={savingId === p.id || isSelf}
                      >
                        <SelectTrigger className="w-52">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {FUNCOES.map((f) => (
                            <SelectItem key={f} value={f}>
                              {f}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(p.created_at).toLocaleDateString("pt-BR")}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        {isEditing ? (
                          <>
                            <Button size="sm" onClick={() => saveNome(p.id)} disabled={savingId === p.id}>
                              Salvar
                            </Button>
                            <Button size="sm" variant="outline" onClick={cancelEdit}>
                              Cancelar
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button size="sm" variant="outline" onClick={() => startEdit(p)} disabled={savingId === p.id}>
                              Editar
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleDelete(p)}
                              disabled={savingId === p.id || isSelf}
                              title={isSelf ? "Você não pode excluir sua própria conta" : "Excluir usuário"}
                            >
                              Excluir
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        <p className="text-xs text-muted-foreground mt-4">
          Total: {filtered.length} de {profiles.length} usuário(s). Para resetar
          senha de um usuário, use o painel do Supabase &rarr; Authentication &rarr; Users.
        </p>
      </div>
    </div>
  );
}
