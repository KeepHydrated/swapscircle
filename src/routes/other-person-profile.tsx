import { createFileRoute } from "@tanstack/react-router";
import RequireAuth from "@/components/auth/RequireAuth";
import OtherPersonProfile from "@/pages/OtherPersonProfile";

export const Route = createFileRoute("/other-person-profile")({
  component: () => (
    <RequireAuth>
      <OtherPersonProfile />
    </RequireAuth>
  ),
});
