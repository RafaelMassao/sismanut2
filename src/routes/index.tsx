import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const { user, profile, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/login", replace: true });
      return;
    }
    if (!profile) return;
    switch (profile.funcao) {
      case "Admin":
        navigate({ to: "/admin", replace: true });
        break;
      case "Gestão":
        navigate({ to: "/gestao", replace: true });
        break;
      case "Docente":
        navigate({ to: "/docente", replace: true });
        break;
      case "TV":
        navigate({ to: "/tv", replace: true });
        break;
      default:
        navigate({ to: "/manutencao", replace: true });
    }
  }, [user, profile, loading, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="text-center">
        <div className="text-primary text-4xl font-black tracking-wide mb-1">SENAI</div>
        <div className="text-foreground text-base font-semibold mb-4">
          Escola SENAI "Ítalo Bologna"
        </div>
        <div className="text-muted-foreground text-sm">Carregando...</div>
      </div>
    </div>
  );
}
