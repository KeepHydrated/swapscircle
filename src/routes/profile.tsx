import { createFileRoute } from "@tanstack/react-router";
import RequireAuth from "@/components/auth/RequireAuth";
import UserProfile from "@/pages/UserProfile";

export const Route = createFileRoute("/profile")({
  component: () => (
    <RequireAuth>
      <UserProfile />
    </RequireAuth>
  ),
});
