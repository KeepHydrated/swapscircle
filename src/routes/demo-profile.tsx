import { createFileRoute, redirect } from "@tanstack/react-router";

// The demo pages are gone; old links land on the home page.
export const Route = createFileRoute("/demo-profile")({
  beforeLoad: () => {
    throw redirect({ to: "/", statusCode: 301 });
  },
});
