import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/_app/gestao")({
  component: () => (
    <Placeholder titulo="Painel de Gestão" subtitulo="Painel Operacional e Gerencial" />
  ),
});

export const RouteAdmin = createFileRoute;

function Placeholder({ titulo, subtitulo }: { titulo: string; subtitulo: string }) {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  return (
    <div className="min-h-screen bg-white p-8">
      <div className="max-w-6xl mx-auto">
        <header className="flex items-center justify-between border-b-2 border-primary pb-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-primary">{titulo}</h1>
            <p className="text-sm text-muted-foreground">{subtitulo} — {profile?.nome_completo}</p>
          </div>
          <button onClick={() => signOut().then(() => navigate({ to: "/login" }))} className="btn-senai">
            Sair
          </button>
        </header>
        <div className="p-12 border border-border rounded-lg text-center text-muted-foreground">
          Dashboards serão implementados na próxima etapa.
        </div>
      </div>
    </div>
  );
}
