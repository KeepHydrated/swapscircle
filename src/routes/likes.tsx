import { createFileRoute } from "@tanstack/react-router";
import RequireAuth from "@/components/auth/RequireAuth";
import Likes from "@/pages/Likes";

export const Route = createFileRoute("/likes")({
  component: () => (
    <RequireAuth>
      <Likes />
    </RequireAuth>
  ),
});
