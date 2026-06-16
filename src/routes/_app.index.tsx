import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/_app/")({
  component: Home,
});

function Home() {
  const { user, profile, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/login" });
      return;
    }
    if (!profile) return;
    // Roteamento por função
    switch (profile.funcao) {
      case "Admin":
        navigate({ to: "/admin" });
        break;
      case "Gestão":
        navigate({ to: "/gestao" });
        break;
      case "Docente":
        navigate({ to: "/docente" });
        break;
      default:
        navigate({ to: "/manutencao" });
    }
  }, [user, profile, loading, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center text-muted-foreground">
      Carregando...
    </div>
  );
}
