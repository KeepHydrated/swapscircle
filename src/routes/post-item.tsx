import { createFileRoute } from "@tanstack/react-router";
import PostItemNew from "@/pages/PostItemNew";

export const Route = createFileRoute("/post-item")({
  component: () => <PostItemNew />,
});
