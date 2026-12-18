import { createFileRoute } from "@tanstack/react-router";
import RequireAuth from "@/components/auth/RequireAuth";
import Admin from "@/pages/Admin";

export const Route = createFileRoute("/admin")({
  component: () => (
    <RequireAuth>
      <Admin />
    </RequireAuth>
  ),
});
