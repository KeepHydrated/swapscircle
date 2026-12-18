import { createFileRoute } from "@tanstack/react-router";
import ItemDetails from "@/pages/ItemDetails";

export const Route = createFileRoute("/item/$itemId")({
  component: () => <ItemDetails />,
});
