import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/docente")({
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
          <button className="btn-senai h-32 text-lg">Manutenção Autônoma</button>
          <button className="btn-senai h-32 text-lg">Inserir Alerta</button>
          <button className="btn-senai h-32 text-lg">Análise de Dados</button>
        </div>
        <p className="text-center text-sm text-muted-foreground mt-8">
          Telas serão implementadas na próxima etapa.
        </p>
      </div>
    </div>
  );
}
