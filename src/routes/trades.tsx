import { createFileRoute } from "@tanstack/react-router";
import RequireAuth from "@/components/auth/RequireAuth";
import Trades from "@/pages/Trades";

export const Route = createFileRoute("/trades")({
  component: () => (
    <RequireAuth>
      <Trades />
    </RequireAuth>
  ),
});
