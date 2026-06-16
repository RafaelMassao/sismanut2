import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

export const Route = createFileRoute("/")({
  component: Redirect,
});

function Redirect() {
  const navigate = useNavigate();
  useEffect(() => {
    // Route group / é tratado via _app/index. Redirecionamos para a home autenticada.
    navigate({ to: "/login", replace: true });
  }, [navigate]);
  return null;
}
