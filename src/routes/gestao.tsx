import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/gestao")({
  component: () => (
    <Placeholder titulo="Painel de Gestão" subtitulo="Painel Operacional e Gerencial" />
  ),
});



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
          <div className="flex gap-2">
            <Link to="/manutencao" className="btn-senai">Manutenção Autônoma</Link>
            <button onClick={() => signOut().then(() => navigate({ to: "/login" }))} className="px-4 py-2 rounded-md border border-border hover:bg-muted text-sm">
              Sair
            </button>
          </div>
        </header>
        <div className="p-12 border border-border rounded-lg text-center text-muted-foreground">
          Dashboards serão implementados na próxima etapa.
        </div>
      </div>
    </div>
  );
}
