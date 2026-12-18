import { createFileRoute } from "@tanstack/react-router";
import PostingRules from "@/pages/PostingRules";

export const Route = createFileRoute("/posting-rules")({
  component: () => <PostingRules />,
});
