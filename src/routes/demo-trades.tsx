import { createFileRoute } from "@tanstack/react-router";
import DemoTrades from "@/pages/DemoTrades";

export const Route = createFileRoute("/demo-trades")({
  component: () => <DemoTrades />,
});
