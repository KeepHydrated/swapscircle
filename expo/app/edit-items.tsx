import { Image } from "expo-image";
import { router, Stack } from "expo-router";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogInNotice, Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { getMyProfile } from "@/lib/api.gen";
import { screenHeader } from "@/lib/screen-header";
import { useSession } from "@/lib/supabase-auth";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

const loadItems = async () => (await getMyProfile()).items;

// Your own listings, one per row, opened from Edit items on the profile.
// Only the Edit button on a row opens the form, so scrolling the list never opens one by accident.
export default function EditItemsScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  const { state, reload } = useLoaded(loadItems, Boolean(session));

  const empty = loading ? undefined : !session ? (
    <LogInNotice title="Your items live here" body="Log in to edit them." />
  ) : state.status === "loading" ? (
    <View>
      {[0, 1, 2].map((n) => (
        <View key={n} className="min-h-[88px] flex-row items-center gap-item border-b border-border">
          <View className="h-[64px] w-[64px] rounded-[12px] bg-muted" />
          <View className="h-[16px] w-1/2 rounded-full bg-muted" />
        </View>
      ))}
    </View>
  ) : state.status === "failed" ? (
    <Notice title="Your items didn't load" body="Check your connection and try again.">
      <Button onPress={() => void reload()}>Try again</Button>
    </Notice>
  ) : state.status === "unavailable" ? (
    <Notice title="Your items aren't available here" body="They appear once the app is connected to SwapsCircle." />
  ) : (
    <Notice title="No listings yet" body="Items you put up for trade appear here.">
      <Button onPress={() => router.navigate("/post")}>Add an item</Button>
    </Notice>
  );

  return (
    <>
      <Stack.Screen options={screenHeader(c, "Back to profile")} />
      <FlatList
        data={session && state.status === "ready" ? state.data : []}
        keyExtractor={(item) => item.id}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: c.background }}
        contentContainerStyle={{ paddingHorizontal: space.margin, paddingBottom: insets.bottom + space.group, flexGrow: 1 }}
        ListEmptyComponent={empty}
        renderItem={({ item }) => (
          <View testID="edit-item-row" className="min-h-[88px] flex-row items-center gap-item border-b border-border">
            <Image
              source={item.imageUrl ? { uri: item.imageUrl } : undefined}
              contentFit="cover"
              style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: c.muted }}
            />
            <Text className="flex-1 text-[17px] leading-[22px] text-foreground" numberOfLines={2}>
              {item.name}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Edit ${item.name}`}
              onPress={() => router.push({ pathname: "/edit-item/[id]", params: { id: item.id } })}
              className="min-h-[44px] min-w-[64px] items-center justify-center rounded-full bg-secondary px-inset active:opacity-60"
            >
              <Text className="text-[15px] font-semibold leading-5 text-primary">Edit</Text>
            </Pressable>
          </View>
        )}
      />
    </>
  );
}
