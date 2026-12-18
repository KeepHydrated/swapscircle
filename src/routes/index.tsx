import { createFileRoute } from "@tanstack/react-router";
import Test2 from "@/pages/Test2";

export const Route = createFileRoute("/")({
  component: () => <Test2 />,
});
