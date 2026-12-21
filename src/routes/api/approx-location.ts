import { createFileRoute } from "@tanstack/react-router";

import { approxLocationOf } from "@/lib/approx-location";

// Tells a visitor's browser the approximate place of its own connection. It holds nobody else's data.
export const Route = createFileRoute("/api/approx-location")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        Response.json(approxLocationOf(request), { headers: { "Cache-Control": "private, no-store" } }),
    },
  },
});
