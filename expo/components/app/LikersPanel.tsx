import { useCallback } from "react";
import { View } from "react-native";

import { PersonRow } from "@/components/app/FollowPanel";
import { Notice } from "@/components/app/Notice";
import { SidePanel } from "@/components/app/SidePanel";
import { Button } from "@/components/ui/Button";
import { listItemLikers } from "@/lib/api.gen";
import { useLoaded } from "@/lib/use-loaded";

// The people who liked one of your own listings, in a panel that slides over the listing.
// Each person closes the panel and opens their profile. Only the owner is ever shown this.
export function LikersPanel({ itemId, open, onClose }: { itemId: string; open: boolean; onClose: () => void }) {
  const load = useCallback(async () => ({ itemId, people: (await listItemLikers({ id: itemId })).people }), [itemId]);
  // Nothing is fetched until the panel is first opened.
  const { state, reload } = useLoaded(load, open);
  // A list loaded for another listing is never shown here: it waits as loading until its own arrives.
  const people = state.status === "ready" && state.data.itemId === itemId ? state.data.people : null;

  return (
    <SidePanel open={open} title="People who liked this" onClose={onClose}>
      {people && people.length > 0 ? (
        people.map((person) => <PersonRow key={person.userId} person={person} onClose={onClose} />)
      ) : people ? (
        <Notice title="No likes yet" body="People who like this item are listed here." />
      ) : state.status === "failed" ? (
        <Notice title="Likes didn't load" body="Check your connection and try again.">
          <Button onPress={() => void reload()}>Try again</Button>
        </Notice>
      ) : state.status === "unavailable" ? (
        <Notice title="Likes aren't available here" body="They appear once the app is connected to SwapsCircle." />
      ) : (
        <View>
          {[0, 1, 2].map((n) => (
            <View key={n} className="min-h-[72px] flex-row items-center gap-item border-b border-border">
              <View className="h-[48px] w-[48px] rounded-full bg-muted" />
              <View className="h-[16px] w-1/2 rounded-full bg-muted" />
            </View>
          ))}
        </View>
      )}
    </SidePanel>
  );
}
