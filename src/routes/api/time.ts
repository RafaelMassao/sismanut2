import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/time")({
  server: {
    handlers: {
      GET: async () => {
        const now = new Date();

        return Response.json(
          {
            epochMs: now.getTime(),
            iso: now.toISOString(),
          },
          {
            headers: {
              "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
            },
          },
        );
      },
    },
  },
});