import { Image } from "expo-image";
import { router, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { FlatList, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/app/Avatar";
import { Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { screenHeader } from "@/lib/screen-header";
import { useSession } from "@/lib/supabase-auth";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

export type RemovableRow = { key: string; name: string; imageUrl: string | null };

// A settings list whose rows can be taken off it: hidden items to unhide, blocked people to unblock.
export function RemovableList({
  title,
  load,
  remove,
  action,
  round = false,
  emptyTitle,
  emptyBody,
}: {
  title: string;
  load: () => Promise<RemovableRow[]>;
  remove: (key: string) => Promise<unknown>;
  action: string;
  round?: boolean;
  emptyTitle: string;
  emptyBody: string;
}) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  const { state, reload } = useLoaded(load, Boolean(session));
  const [rows, setRows] = useState<RemovableRow[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (state.status === "ready") setRows(state.data);
  }, [state]);

  const take = (row: RemovableRow) => {
    // The row leaves at once; a failed save puts the list back.
    setProblem(null);
    setRows((current) => (current ?? []).filter((other) => other.key !== row.key));
    remove(row.key).catch(() => {
      setProblem(`${row.name} is still on this list. Check your connection and try again.`);
      void reload();
    });
  };

  const empty = loading ? undefined : !session ? (
    <Notice title="Log in to see this" body="It appears once you are logged in.">
      <Button onPress={() => router.push("/login")}>Log in</Button>
    </Notice>
  ) : state.status === "failed" ? (
    <Notice title={`${title} didn't load`} body="Check your connection and try again.">
      <Button onPress={() => void reload()}>Try again</Button>
    </Notice>
  ) : state.status === "unavailable" ? (
    <Notice title={`${title} isn't available here`} body="It appears once the app is connected to SwapsCircle." />
  ) : rows === null ? (
    <View>
      {[0, 1, 2].map((n) => (
        <View key={n} className="min-h-[72px] flex-row items-center gap-item border-b border-border">
          <View className={round ? "h-[48px] w-[48px] rounded-full bg-muted" : "h-[48px] w-[48px] rounded-control bg-muted"} />
          <View className="h-[16px] w-1/2 rounded-full bg-muted" />
        </View>
      ))}
    </View>
  ) : (
    <Notice title={emptyTitle} body={emptyBody} />
  );

  return (
    <>
      <Stack.Screen options={screenHeader(c, title)} />
      <FlatList
        data={session && rows ? rows : []}
        keyExtractor={(row) => row.key}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: c.background }}
        contentContainerStyle={{ paddingHorizontal: space.margin, paddingBottom: insets.bottom + space.group, flexGrow: 1 }}
        ListHeaderComponent={
          problem ? (
            <Text accessibilityLiveRegion="polite" className="py-stack text-[15px] leading-5 text-destructive">
              {problem}
            </Text>
          ) : undefined
        }
        ListEmptyComponent={empty}
        renderItem={({ item }) => (
          <View className="min-h-[72px] flex-row items-center gap-item border-b border-border">
            {round ? (
              <Avatar name={item.name} url={item.imageUrl} size={48} />
            ) : item.imageUrl ? (
              <Image
                source={{ uri: item.imageUrl }}
                contentFit="cover"
                transition={200}
                style={{ width: 48, height: 48, borderRadius: 8 }}
                accessibilityLabel={item.name}
              />
            ) : (
              <View className="h-[48px] w-[48px] rounded-control bg-muted" />
            )}
            <Text className="flex-1 text-[17px] leading-[22px] text-foreground" numberOfLines={2}>
              {item.name}
            </Text>
            <Button variant="tinted" accessibilityLabel={`${action} ${item.name}`} onPress={() => take(item)}>
              {action}
            </Button>
          </View>
        )}
      />
    </>
  );
}
