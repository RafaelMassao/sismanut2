import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { useEffect } from "react";

export const Route = createFileRoute("/docente")({
  component: DocenteHome,
});

function DocenteHome() {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  return (
    <div className="min-h-screen bg-white p-8">
      <div className="max-w-4xl mx-auto">
        <header className="flex items-center justify-between border-b-2 border-primary pb-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-primary">Área do Docente</h1>
            <p className="text-sm text-muted-foreground">{profile?.nome_completo}</p>
          </div>
          <button onClick={() => signOut().then(() => navigate({ to: "/login" }))} className="btn-senai">
            Sair
          </button>
        </header>
        <div className="grid sm:grid-cols-3 gap-4">
          <Link to="/manutencao" className="btn-senai h-32 text-lg flex items-center justify-center text-center">
            Manutenção Autônoma
          </Link>
          <Link to="/corretiva" className="btn-senai h-32 text-lg flex items-center justify-center text-center">
            Alertas Corretivos
          </Link>
          <Link to="/painel-docente" className="btn-senai h-32 text-lg flex items-center justify-center text-center">
            Painel Operacional
          </Link>
        </div>
      </div>
    </div>
  );
}
