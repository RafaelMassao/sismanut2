// Placeholder de páginas — implementação completa virá na próxima iteração
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/_app/manutencao")({
  component: () => <Placeholder titulo="Formulário de Manutenção Autônoma" />,
});

function Placeholder({ titulo }: { titulo: string }) {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  return (
    <div className="min-h-screen bg-white p-8">
      <div className="max-w-4xl mx-auto">
        <header className="flex items-center justify-between border-b-2 border-primary pb-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-primary">{titulo}</h1>
            <p className="text-sm text-muted-foreground">
              {profile?.nome_completo} — {profile?.funcao}
            </p>
          </div>
          <button onClick={() => signOut().then(() => navigate({ to: "/login" }))} className="btn-senai">
            Sair
          </button>
        </header>
        <div className="p-8 border border-border rounded-lg bg-muted/30 text-center">
          <p className="text-muted-foreground">
            Esta tela será implementada na próxima etapa.
          </p>
        </div>
      </div>
    </div>
  );
}
