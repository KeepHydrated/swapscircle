import { RemovableList } from "@/components/app/RemovableList";
import { listHiddenItems, unhideItem } from "@/lib/api.gen";

const load = async () => (await listHiddenItems()).items.map((item) => ({ key: item.id, name: item.name, imageUrl: item.imageUrl }));
const remove = (id: string) => unhideItem({ id });

export default function HiddenItemsScreen() {
  return (
    <RemovableList
      title="Hidden items"
      load={load}
      remove={remove}
      action="Unhide"
      emptyTitle="No hidden items"
      emptyBody="Listings you hide stay out of your way and are kept here."
    />
  );
}
