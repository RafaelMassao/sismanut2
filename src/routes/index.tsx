import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import type { Funcao } from "@/lib/db/types";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const { user, profile, loading } = useAuth();
  const navigate = useNavigate();

  const goByFuncao = useCallback(
    (funcao: Funcao) => {
      switch (funcao) {
        case "Admin":
          navigate({ to: "/admin", replace: true });
          break;
        case "Gestão":
          navigate({ to: "/gestao", replace: true });
          break;
        case "Docente":
        case "Instrutor":
          navigate({ to: "/docente", replace: true });
          break;
        case "TV":
          navigate({ to: "/tv", replace: true });
          break;
        default:
          navigate({ to: "/manutencao", replace: true });
      }
    },
    [navigate],
  );

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/login", replace: true });
      return;
    }
    if (profile) {
      goByFuncao(profile.funcao);
      return;
    }

    const fallback = window.setTimeout(() => {
      // No Raspberry/TV, se a rede bloquear a leitura do perfil, abre o painel
      // da TV em vez de ficar preso em "Carregando..." para sempre.
      navigate({ to: "/tv", replace: true });
    }, 4000);
    return () => window.clearTimeout(fallback);
  }, [user, profile, loading, navigate, goByFuncao]);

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
