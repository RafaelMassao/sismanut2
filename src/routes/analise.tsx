import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PainelOperacionalBody } from "./painel-docente";
import { PainelGerencialBody } from "./gestao";

export const Route = createFileRoute("/analise")({
  component: AnalisePage,
});

function AnalisePage() {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Carregando…</div>;
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b-2 border-primary">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-primary">Análise de Dados — Usinagem II</h1>
            <p className="text-sm text-muted-foreground">{profile?.nome_completo} · {profile?.funcao}</p>
          </div>
          <div className="flex items-center gap-1">
            <Link to="/docente" className="btn-senai">Voltar</Link>
            <button
              onClick={() => signOut().then(() => navigate({ to: "/login" }))}
              className="px-4 py-2 rounded-md border border-border hover:bg-muted text-sm"
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6">
        <Tabs defaultValue="operacional" className="w-full">
          <TabsList className="mb-4">
            <TabsTrigger value="operacional">Painel Operacional</TabsTrigger>
            <TabsTrigger value="gerencial">Painel Gerencial</TabsTrigger>
          </TabsList>
          <TabsContent value="operacional">
            <PainelOperacionalBody mostrarNI />
          </TabsContent>
          <TabsContent value="gerencial">
            <PainelGerencialBody mostrarNI />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
