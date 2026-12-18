import { createFileRoute } from "@tanstack/react-router";
import DemoProfile from "@/pages/DemoProfile";

export const Route = createFileRoute("/demo-profile")({
  component: () => <DemoProfile />,
});
