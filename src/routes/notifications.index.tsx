import { createFileRoute } from "@tanstack/react-router";
import RequireAuth from "@/components/auth/RequireAuth";
import Notifications from "@/pages/Notifications";

export const Route = createFileRoute("/notifications/")({
  component: () => (
    <RequireAuth>
      <Notifications />
    </RequireAuth>
  ),
});
