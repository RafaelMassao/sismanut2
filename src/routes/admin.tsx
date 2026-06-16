import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/_app/admin")({
  component: AdminPage,
});

function AdminPage() {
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
            <h1 className="text-2xl font-bold text-primary">Painel Admin</h1>
            <p className="text-sm text-muted-foreground">
              {profile?.nome_completo} — Super Usuário
            </p>
          </div>
          <button onClick={() => signOut().then(() => navigate({ to: "/login" }))} className="btn-senai">
            Sair
          </button>
        </header>
        <div className="p-12 border border-border rounded-lg text-center text-muted-foreground">
          Gerenciamento de perfis será implementado na próxima etapa.
        </div>
      </div>
    </div>
  );
}
