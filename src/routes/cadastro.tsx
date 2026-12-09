import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase, matriculaToEmail, MATRICULA_INTERNAL_PASSWORD } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { Funcao } from "@/lib/db/types";

export const Route = createFileRoute("/cadastro")({
  validateSearch: (s: Record<string, unknown>) => ({
    matricula: typeof s.matricula === "string" ? s.matricula : undefined,
  }),
  component: CadastroPage,
});

const FUNCOES: Funcao[] = ["Aprendizagem", "Técnico", "FIC", "Manutenção Predial"];

function CadastroPage() {
  const { matricula: matriculaInicial } = Route.useSearch();
  const [matricula, setMatricula] = useState(matriculaInicial ?? "");
  const [nome, setNome] = useState("");
  const [funcao, setFuncao] = useState<Funcao>("Aprendizagem");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();

  const routeForFuncao = (f: Funcao) => {
    switch (f) {
      case "Admin": return "/admin" as const;
      case "Gestão": return "/gestao" as const;
      case "Docente":
      case "Instrutor": return "/docente" as const;
      case "TV": return "/tv" as const;
      default: return "/manutencao" as const;
    }
  };


  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const matriculaLimpo = matricula.trim();
    if (!matriculaLimpo || !nome.trim()) {
      setErr("Preencha todos os campos");
      return;
    }
    if (!/^\d+$/.test(matriculaLimpo)) {
      setErr("Matrícula / NI inválido. Somente números são permitidos.");
      return;
    }
    setBusy(true);
    const email = matriculaToEmail(matricula);
    const { data, error } = await supabase.auth.signUp({
      email,
      password: MATRICULA_INTERNAL_PASSWORD,
    });
    if (error || !data.user) {
      setBusy(false);
      if (error?.message.toLowerCase().includes("already")) {
        setErr("Esta matrícula já está cadastrada.");
      } else {
        setErr(error?.message ?? "Erro ao cadastrar.");
      }
      return;
    }
    // Cria o profile (RLS exige id = auth.uid())
    const { error: pErr } = await supabase.from("profiles").insert([{
      id: data.user.id,
      ni_matricula: matricula.trim(),
      nome_completo: nome.trim(),
      funcao,
    }] as never);
    setBusy(false);
    if (pErr) {
      setErr("Cadastro criado mas falhou perfil: " + pErr.message);
      return;
    }
    // Garante que o AuthProvider já tem o profile antes de navegar,
    // senão o index cai no fallback de 4s e manda pra /tv.
    await refreshProfile();
    navigate({ to: routeForFuncao(funcao), replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-white px-4">
      <div className="w-full max-w-md border-2 border-primary rounded-lg p-8 bg-white">
        <h1 className="text-2xl font-bold text-primary text-center mb-6">Cadastro</h1>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Matrícula / NI</label>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={matricula}
              onChange={(e) => setMatricula(e.target.value.replace(/\D/g, ""))}
              onInvalid={(e) => e.currentTarget.setCustomValidity("Digite apenas números")}
              onInput={(e) => e.currentTarget.setCustomValidity("")}
              className="w-full h-10 px-3 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder="Somente números"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Nome Completo</label>
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full h-10 px-3 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Função</label>
            <select
              value={funcao}
              onChange={(e) => setFuncao(e.target.value as Funcao)}
              className="w-full h-10 px-3 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary bg-white"
            >
              {FUNCOES.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
          {err && <p className="text-sm text-destructive">{err}</p>}
          <button type="submit" disabled={busy} className="btn-senai w-full">
            {busy ? "Cadastrando..." : "Cadastrar"}
          </button>
          <p className="text-center text-sm">
            <Link to="/login" className="text-primary font-semibold hover:underline">
              Voltar ao login
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
