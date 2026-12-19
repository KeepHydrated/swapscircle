import { createFileRoute } from "@tanstack/react-router";
import DeleteAccount from "@/pages/DeleteAccount";

export const Route = createFileRoute("/delete-account")({
  head: () => ({
    meta: [
      { title: "Delete your account — SwapsCircle" },
      { name: "description", content: "How to delete your SwapsCircle account and what is removed when you do." },
    ],
    links: [{ rel: "canonical", href: "https://swapscircle.com/delete-account" }],
  }),
  component: () => <DeleteAccount />,
});
