import { createFileRoute } from "@tanstack/react-router";
import RequireAuth from "@/components/auth/RequireAuth";
import Messages from "@/pages/Messages";

export const Route = createFileRoute("/messages")({
  component: () => (
    <RequireAuth>
      <Messages />
    </RequireAuth>
  ),
});
