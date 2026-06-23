import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase, matriculaToEmail, MATRICULA_INTERNAL_PASSWORD } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const [tab, setTab] = useState<"login" | "gestao">("login");
  const [matricula, setMatricula] = useState("");
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { user: current, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && current) navigate({ to: "/" });
  }, [current, loading, navigate]);

  const submitMatricula = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!matricula.trim()) return setErr("Informe a matrícula");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: matriculaToEmail(matricula),
      password: MATRICULA_INTERNAL_PASSWORD,
    });
    setBusy(false);
    if (error) {
      setErr("Matrícula não encontrada. Faça seu cadastro.");
      return;
    }
    navigate({ to: "/" });
  };

  const submitGestao = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!user.trim() || !pass) return setErr("Preencha usuário e senha");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: matriculaToEmail(user),
      password: pass,
    });
    setBusy(false);
    if (error) {
      setErr("Usuário ou senha inválidos.");
      return;
    }
    navigate({ to: "/" });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-white px-4">
      <div className="w-full max-w-md border-2 border-primary rounded-lg p-8 bg-white shadow-sm">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-primary">SENAI Ítalo Bologna</h1>
          <p className="text-sm text-muted-foreground mt-1">Sistema de Manutenção</p>
        </div>

        <div className="flex border-b border-border mb-6">
          <button
            type="button"
            onClick={() => setTab("login")}
            className={`flex-1 py-2 font-semibold ${tab === "login" ? "text-primary border-b-2 border-primary" : "text-muted-foreground"}`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => setTab("gestao")}
            className={`flex-1 py-2 font-semibold ${tab === "gestao" ? "text-primary border-b-2 border-primary" : "text-muted-foreground"}`}
          >
            Admin
          </button>
        </div>

        {tab === "login" ? (
          <form onSubmit={submitMatricula} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Matrícula / NI</label>
              <input
                type="text"
                value={matricula}
                onChange={(e) => setMatricula(e.target.value)}
                className="w-full h-10 px-3 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder="Ex: 123456"
                autoFocus
              />
            </div>
            {err && <p className="text-sm text-destructive">{err}</p>}
            <button type="submit" disabled={busy} className="btn-senai w-full">
              {busy ? "Entrando..." : "OK"}
            </button>
            <p className="text-center text-sm">
              <Link
                to="/cadastro"
                search={matricula.trim() ? { matricula: matricula.trim() } : undefined}
                className="text-primary font-semibold hover:underline"
              >
                Cadastre-se
              </Link>
            </p>
          </form>
        ) : (
          <form onSubmit={submitGestao} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Usuário</label>
              <input
                type="text"
                value={user}
                onChange={(e) => setUser(e.target.value)}
                className="w-full h-10 px-3 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder="admin"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Senha</label>
              <input
                type="password"
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                className="w-full h-10 px-3 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            {err && <p className="text-sm text-destructive">{err}</p>}
            <button type="submit" disabled={busy} className="btn-senai w-full">
              {busy ? "Entrando..." : "OK"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
