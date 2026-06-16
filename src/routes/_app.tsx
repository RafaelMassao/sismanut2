import { Outlet, createFileRoute } from "@tanstack/react-router";
import { AuthProvider } from "@/hooks/useAuth";

export const Route = createFileRoute("/_app")({
  component: () => (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  ),
});
