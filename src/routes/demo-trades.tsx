import { createFileRoute, redirect } from "@tanstack/react-router";

// The demo pages are gone; old links land on the home page.
export const Route = createFileRoute("/demo-trades")({
  beforeLoad: () => {
    throw redirect({ to: "/", statusCode: 301 });
  },
});
