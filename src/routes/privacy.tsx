import { createFileRoute } from "@tanstack/react-router";
import Privacy from "@/pages/Privacy";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — SwapsCircle" },
      { name: "description", content: "What the SwapsCircle website and phone app collect, how it is used, and how to delete your account." },
    ],
    links: [{ rel: "canonical", href: "https://swapscircle.com/privacy" }],
  }),
  component: () => <Privacy />,
});
