import { createFileRoute } from "@tanstack/react-router";
import RequireAuth from "@/components/auth/RequireAuth";
import PostItemNew from "@/pages/PostItemNew";

export const Route = createFileRoute("/edit-item/$itemId")({
  component: () => (
    <RequireAuth>
      <PostItemNew />
    </RequireAuth>
  ),
});
