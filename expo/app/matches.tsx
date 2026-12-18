import { Image } from "expo-image";
import { router, Stack } from "expo-router";
import { useCallback } from "react";
import { FlatList, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogInNotice, Notice } from "@/components/app/Notice";
import { ItemCard, ItemCardSkeleton } from "@/components/listings/ItemCard";
import { Button } from "@/components/ui/Button";
import { listMyMatches } from "@/lib/api.gen";
import { useShown } from "@/lib/hidden-store";
import { useColumns } from "@/lib/layout";
import { screenHeader } from "@/lib/screen-header";
import { useSession } from "@/lib/supabase-auth";
import { space, useThemeColors } from "@/lib/theme";
import { SAMPLE_MATCHES } from "@/lib/sample-matches";
import { useLoaded } from "@/lib/use-loaded";

// Other people's listings that fit one of yours, and whose owners asked for something like it.
export default function MatchesScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { columns, width } = useColumns(150, space.item, space.inset);
  const { session, loading } = useSession();
  const { state, reload } = useLoaded(listMyMatches, Boolean(session));
  const ready = session && state.status === "ready" ? state.data : null;
  // Without the listings just hidden on this phone.
  const shown = useShown(ready ? ready.matches : []);

  // Until there is a real match, examples show what the page looks like. Real matches are never mixed with them.
  const samples = ready !== null && ready.matches.length === 0;
  const rows = samples ? SAMPLE_MATCHES : shown;
  const sampleNote = samples ? (
    <View className="gap-stack pb-item">
      <Text testID="sample-note" className="text-[15px] leading-5 text-muted-foreground">
        {ready.hasListings
          ? "You have no matches yet. These are samples: your real matches appear here when someone's listing fits yours and yours fits theirs."
          : "These are samples. Post an item, and your real matches appear here when someone's listing fits yours and yours fits theirs."}
      </Text>
      <View className="flex-row">
        {ready.hasListings ? (
          <Button variant="tinted" onPress={() => router.navigate("/")}>
            Browse listings
          </Button>
        ) : (
          <Button onPress={() => router.navigate("/post")}>Post an item</Button>
        )}
      </View>
    </View>
  ) : undefined;

  const empty = loading ? undefined : !session ? (
    <LogInNotice title="Your matches live here" body="Log in to see listings that fit what you're trading." />
  ) : state.status === "loading" ? (
    <View className="flex-row flex-wrap" style={{ gap: space.item, rowGap: space.margin }}>
      {Array.from({ length: columns * 2 }, (_, i) => (
        <ItemCardSkeleton key={i} width={width} />
      ))}
    </View>
  ) : state.status === "failed" ? (
    <Notice title="Your matches didn't load" body="Check your connection and try again.">
      <Button onPress={() => void reload()}>Try again</Button>
    </Notice>
  ) : state.status === "unavailable" ? (
    <Notice title="Matches aren't available here" body="They appear once the app is connected to SwapsCircle." />
  ) : ready && !ready.hasListings ? (
    <Notice title="Post an item to get matches" body="Matches are listings whose owners want something like yours.">
      <Button onPress={() => router.navigate("/post")}>Post an item</Button>
    </Notice>
  ) : (
    <Notice title="No matches yet" body="They show up when someone's listing fits yours and yours fits theirs.">
      <Button variant="tinted" onPress={() => router.navigate("/")}>
        Browse listings
      </Button>
    </Notice>
  );

  return (
    <>
      <Stack.Screen options={screenHeader(c, "Matches")} />
      <FlatList
        key={columns}
        data={rows}
        ListHeaderComponent={sampleNote}
        keyExtractor={(item) => item.id}
        numColumns={columns}
        renderItem={({ item }) => (
          <View>
            <ItemCard item={item} width={width} sample={samples} trail={() => shown.map((other) => other.id)} />
            {/* Your own listing it matches, in the corner as on the website. */}
            <View
              pointerEvents="none"
              testID="matched-with"
              accessibilityLabel={`Matches your ${item.myItemName}`}
              style={{
                position: "absolute",
                top: 8,
                left: 8,
                width: 40,
                height: 40,
                borderRadius: 20,
                overflow: "hidden",
                borderWidth: 2,
                borderColor: c.background,
                backgroundColor: c.muted,
              }}
            >
              {item.myItemImageUrl ? (
                <Image source={{ uri: item.myItemImageUrl }} contentFit="cover" style={{ width: "100%", height: "100%" }} />
              ) : null}
            </View>
          </View>
        )}
        columnWrapperStyle={columns > 1 ? { gap: space.item } : undefined}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: c.background }}
        contentContainerStyle={{
          paddingHorizontal: space.inset,
          paddingTop: space.item,
          paddingBottom: insets.bottom + space.group,
          rowGap: space.margin,
          flexGrow: 1,
        }}
        ListEmptyComponent={empty}
      />
    </>
  );
}
