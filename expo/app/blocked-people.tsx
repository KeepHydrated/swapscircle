import { RemovableList } from "@/components/app/RemovableList";
import { listBlockedPeople, unblockPerson } from "@/lib/api.gen";

const load = async () =>
  (await listBlockedPeople()).people.map((person) => ({ key: person.userId, name: person.name, imageUrl: person.avatarUrl }));
const remove = (userId: string) => unblockPerson({ userId });

export default function BlockedPeopleScreen() {
  return (
    <RemovableList
      title="Blocked people"
      load={load}
      remove={remove}
      action="Unblock"
      round
      emptyTitle="Nobody is blocked"
      emptyBody="People you block on swapscircle.com are listed here."
    />
  );
}
