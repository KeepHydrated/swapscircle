import { Image } from "expo-image";
import { router, Stack } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogInNotice, Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import {
  deleteMyDraft,
  listMyDrafts,
  saveMyDraft,
  type ListMyDraftsOutput,
} from "@/lib/api.gen";
import { screenHeader } from "@/lib/screen-header";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

type Draft = ListMyDraftsOutput["drafts"][number];
const CONDITIONS = ["New", "Like New", "Good", "Fair", "Poor"] as const;
const PRICES = ["$0-50", "$50-100", "$100-250", "$250-500", "$500+"] as const;

// Items a person started posting and saved for later, one per row.
// Only the Edit button on a row opens the draft, so scrolling the list never opens one by accident.
export default function DraftsScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { session, loading } = useSession();
  const { state, reload } = useLoaded(listMyDrafts, Boolean(session));
  // Deleted rows leave at once; the list catches up with the server afterwards.
  const [gone, setGone] = useState<string[]>([]);
  const drafts =
    session && state.status === "ready"
      ? state.data.drafts.filter((draft) => !gone.includes(draft.id))
      : [];
  const max = state.status === "ready" ? state.data.max : 5;

  const remove = async (draft: Draft) => {
    setGone((ids) => [...ids, draft.id]);
    try {
      await deleteMyDraft({ id: draft.id });
    } catch {
      setGone((ids) => ids.filter((id) => id !== draft.id));
      toast.show({ message: "That draft wasn't deleted" });
      return;
    }
    toast.show({
      message: "Draft deleted",
      action: {
        label: "Undo",
        onPress: () => {
          const { id: _id, savedAt: _savedAt, ...fields } = draft;
          void saveMyDraft({
            ...fields,
            category: fields.category ?? "",
            condition:
              CONDITIONS.find((value) => value === fields.condition) ?? null,
            priceRange:
              PRICES.find((value) => value === fields.priceRange) ?? null,
            wantsConditions: CONDITIONS.filter((value) =>
              fields.wantsConditions.includes(value),
            ),
            wantsPriceRanges: PRICES.filter((value) =>
              fields.wantsPriceRanges.includes(value),
            ),
          })
            .then(reload)
            .catch(() =>
              toast.show({ message: "That draft couldn't be brought back" }),
            );
        },
      },
    });
  };

  const empty = loading ? undefined : !session ? (
    <LogInNotice title="Your drafts live here" body="Log in to finish them." />
  ) : state.status === "loading" ? (
    <View>
      {[0, 1].map((n) => (
        <View
          key={n}
          className="min-h-[88px] flex-row items-center gap-item border-b border-border"
        >
          <View className="h-[64px] w-[64px] rounded-[12px] bg-muted" />
          <View className="h-[16px] w-1/2 rounded-full bg-muted" />
        </View>
      ))}
    </View>
  ) : state.status === "failed" ? (
    <Notice
      title="Your drafts didn't load"
      body="Check your connection and try again."
    >
      <Button onPress={() => void reload()}>Try again</Button>
    </Notice>
  ) : state.status === "unavailable" ? (
    <Notice
      title="Drafts aren't available here"
      body="They appear once the app is connected to SwapsCircle."
    />
  ) : (
    <Notice
      title="No drafts"
      body="Items you start posting and save for later appear here."
    >
      <Button onPress={() => router.navigate("/post")}>Add an item</Button>
    </Notice>
  );

  return (
    <>
      <Stack.Screen options={screenHeader(c)} />
      <FlatList
        data={drafts}
        keyExtractor={(draft) => draft.id}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: c.background }}
        contentContainerStyle={{
          paddingHorizontal: space.margin,
          paddingBottom: insets.bottom + space.group,
          flexGrow: 1,
        }}
        ListEmptyComponent={empty}
        ListHeaderComponent={
          drafts.length > 0 ? (
            <Text className="pb-stack text-[15px] leading-5 text-muted-foreground">
              {drafts.length} of {max} drafts
            </Text>
          ) : undefined
        }
        renderItem={({ item: draft }) => {
          const title = draft.name || "Untitled draft";
          return (
            <View
              testID="draft-row"
              className="min-h-[88px] flex-row items-center gap-item border-b border-border"
            >
              <Image
                source={
                  draft.photoUrls[0] ? { uri: draft.photoUrls[0] } : undefined
                }
                contentFit="cover"
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 12,
                  backgroundColor: c.muted,
                }}
              />
              <Text
                className="flex-1 text-[17px] leading-[22px] text-foreground"
                numberOfLines={2}
              >
                {title}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Edit ${title}`}
                onPress={() =>
                  router.push({
                    pathname: "/draft/[id]",
                    params: { id: draft.id },
                  })
                }
                className="min-h-[44px] min-w-[64px] items-center justify-center rounded-full bg-secondary px-inset active:opacity-60"
              >
                <Text className="text-[15px] font-semibold leading-5 text-primary">
                  Edit
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Delete ${title}`}
                onPress={() => void remove(draft)}
                className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
              >
                <SymbolView
                  {...symbolProps("trash")}
                  size={20}
                  tintColor={c.mutedForeground}
                />
              </Pressable>
            </View>
          );
        }}
      />
    </>
  );
}
