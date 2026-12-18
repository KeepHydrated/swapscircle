import { createFileRoute } from "@tanstack/react-router";
import RequireAuth from "@/components/auth/RequireAuth";
import NotificationDetails from "@/pages/NotificationDetails";

export const Route = createFileRoute("/notifications/$id")({
  component: () => (
    <RequireAuth>
      <NotificationDetails />
    </RequireAuth>
  ),
});
