import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";

import { Avatar } from "@/components/app/Avatar";
import { Notice } from "@/components/app/Notice";
import { SidePanel } from "@/components/app/SidePanel";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import {
  followUser,
  listUserFollowers,
  listUserFollowing,
  unfollowUser,
} from "@/lib/api.gen";
import { isSamplePerson, SAMPLE_PEOPLE } from "@/lib/sample-friends";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

export type FollowKind = "followers" | "following";

// The people who follow someone, or the people they follow, in a panel that slides over the profile it was opened from.
// Each person closes the panel and opens their profile.
export function FollowPanel({
  kind,
  onClose,
  userId,
  own = false,
  onChanged,
}: {
  kind: FollowKind | null;
  onClose: () => void;
  userId: string;
  own?: boolean;
  onChanged?: () => void;
}) {
  // The list last opened stays drawn while the panel slides away.
  const shown = kind ?? "followers";
  const load = useCallback(
    async () => ({
      kind: shown,
      people: (shown === "followers"
        ? await listUserFollowers({ id: userId })
        : await listUserFollowing({ id: userId })
      ).people,
    }),
    [shown, userId],
  );
  // Nothing is fetched until the panel is first opened.
  const { state, reload } = useLoaded(load, kind !== null && Boolean(userId));
  // The preview fills the list out with labelled samples after the real people; the installed app shows only real ones.
  // A list loaded for the other kind is never shown under this title: it waits as loading until its own arrives.
  const ready =
    state.status === "ready" && state.data.kind === shown
      ? state.data.people
      : null;
  const people = ready
    ? Platform.OS === "web"
      ? [...ready, ...SAMPLE_PEOPLE]
      : ready
    : [];
  const title = shown === "followers" ? "Followers" : "Following";

  return (
    <SidePanel open={kind !== null} title={title} onClose={onClose}>
      {people.length > 0 ? (
        people.map((person) => (
          <PersonRow key={person.userId} person={person} onClose={onClose} onChanged={onChanged} />
        ))
      ) : ready ? (
        shown === "followers" ? (
          <Notice
            title="No followers yet"
            body={
              own
                ? "People who follow you are listed here."
                : "People who follow this person are listed here."
            }
          />
        ) : (
          <Notice
            title="Not following anyone yet"
            body={
              own
                ? "People you follow are listed here."
                : "People this person follows are listed here."
            }
          />
        )
      ) : state.status === "failed" ? (
        <Notice
          title={`${title} didn't load`}
          body="Check your connection and try again."
        >
          <Button onPress={() => void reload()}>Try again</Button>
        </Notice>
      ) : state.status === "unavailable" ? (
        <Notice
          title={`${title} isn't available here`}
          body="It appears once the app is connected to SwapsCircle."
        />
      ) : (
        <View>
          {[0, 1, 2].map((n) => (
            <View
              key={n}
              className="min-h-[72px] flex-row items-center gap-item border-b border-border"
            >
              <View className="h-[48px] w-[48px] rounded-full bg-muted" />
              <View className="h-[16px] w-1/2 rounded-full bg-muted" />
            </View>
          ))}
        </View>
      )}
    </SidePanel>
  );
}

// One person in a list: their photo and name open their profile, and Follow or Following sits on the right.
export function PersonRow({
  person,
  onClose,
  onChanged,
}: {
  person: {
    userId: string;
    name: string;
    avatarUrl: string | null;
    following?: boolean | null;
    rating?: number | null;
    reviewCount?: number;
    tradesCompleted?: number;
  };
  onClose: () => void;
  onChanged?: () => void;
}) {
  const toast = useToast();
  const c = useThemeColors();
  return (
    <View
      testID="follow-row"
      className="min-h-[72px] flex-row items-center gap-item border-b border-border"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${person.name}'s profile`}
        onPress={() => {
          onClose();
          if (isSamplePerson(person.userId))
            return toast.show({
              message:
                "This is a sample person, so there's no profile to open.",
            });
          router.push({
            pathname: "/user/[id]",
            params: { id: person.userId, name: person.name },
          });
        }}
        className="min-h-[72px] flex-1 flex-row items-center gap-item active:opacity-60"
      >
        <Avatar name={person.name} url={person.avatarUrl} size={48} />
        <View className="flex-1 gap-[2px]">
          <View className="flex-row items-center gap-inline">
            <Text
              className="shrink text-[17px] leading-[22px] text-foreground"
              numberOfLines={1}
            >
              {person.name}
            </Text>
            {isSamplePerson(person.userId) ? (
              <View
                testID="sample-badge"
                className="rounded-full bg-muted px-[8px] py-[2px]"
              >
                <Text className="text-[12px] font-semibold leading-[16px] text-muted-foreground">
                  Sample
                </Text>
              </View>
            ) : null}
          </View>
          {/* An older saved backend sends no standing: the name stands alone then. */}
          {typeof person.tradesCompleted === "number" ? (
            <View testID="person-standing" className="flex-row items-center gap-inline">
              {/* Someone with no reviews yet shows their trades alone, so the line never crowds the button. */}
              {typeof person.rating === "number" ? <SymbolView {...symbolProps("star.fill")} size={13} tintColor={c.primary} /> : null}
              <Text className="flex-1 text-[14px] leading-[19px] text-muted-foreground" numberOfLines={1}>
                {`${typeof person.rating === "number" ? `${person.rating.toFixed(1)} (${person.reviewCount ?? 0}) · ` : ""}${person.tradesCompleted} ${person.tradesCompleted === 1 ? "trade" : "trades"}`}
              </Text>
            </View>
          ) : null}
        </View>
      </Pressable>
      {/* An older saved backend sends no follow state, and your own row has none: no button then. */}
      {typeof person.following === "boolean" ? (
        <RowFollow
          userId={person.userId}
          name={person.name}
          following={person.following}
          onChanged={onChanged}
        />
      ) : null}
    </View>
  );
}

// Follow or unfollow someone straight from a list. It takes effect at once and settles on what the server answers;
// a sample person only switches here, and nothing is sent.
function RowFollow({
  userId,
  name,
  following,
  onChanged,
}: {
  userId: string;
  name: string;
  following: boolean;
  onChanged?: () => void;
}) {
  const [shown, setShown] = useState(following);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => setShown(following), [following]);

  const toggle = async () => {
    if (busy) return;
    const before = shown;
    setShown(!before);
    if (isSamplePerson(userId)) return;
    setBusy(true);
    try {
      setShown(
        (await (before ? unfollowUser : followUser)({ id: userId })).following,
      );
      onChanged?.();
    } catch {
      setShown(before);
      toast.show({
        message: "That didn't go through. Check your connection and try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Pressable
      testID={shown ? "row-following" : "row-follow"}
      accessibilityRole="button"
      accessibilityLabel={shown ? `Unfollow ${name}` : `Follow ${name}`}
      accessibilityState={{ selected: shown }}
      onPress={() => void toggle()}
      className="min-h-[44px] min-w-[44px] justify-center active:opacity-60"
    >
      <View
        className={
          shown
            ? "rounded-full bg-primary/15 px-[14px] py-[7px]"
            : "rounded-full bg-primary px-[14px] py-[7px]"
        }
      >
        <Text
          className={
            shown
              ? "text-[14px] font-semibold leading-[18px] text-primary"
              : "text-[14px] font-semibold leading-[18px] text-primary-foreground"
          }
        >
          {shown ? "Following" : "Follow"}
        </Text>
      </View>
    </Pressable>
  );
}

// The follower and following counts on a profile; each opens its list.
export function FollowCounts({
  followers,
  following,
  onOpen,
}: {
  followers: number;
  following: number;
  onOpen: (kind: FollowKind) => void;
}) {
  const link = (kind: FollowKind, label: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => onOpen(kind)}
      className="min-h-[44px] justify-center active:opacity-60"
    >
      <Text className="text-[15px] font-semibold leading-5 text-primary">
        {label}
      </Text>
    </Pressable>
  );
  return (
    <View className="flex-row flex-wrap gap-x-item">
      {link(
        "followers",
        `${followers} ${followers === 1 ? "follower" : "followers"}`,
      )}
      {link("following", `${following} following`)}
    </View>
  );
}
