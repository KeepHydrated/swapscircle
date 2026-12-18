import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { FlatList, ScrollView, Share, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HeaderActions } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { ZoomTarget } from "@/components/ui/ZoomLink";
import { noteLiked } from "@/lib/liked-store";
import { ApiError, getItem, getItemLiked, setItemLiked, type GetItemOutput } from "@/lib/api.gen";
import { READABLE_WIDTH } from "@/lib/layout";
import { valueRange } from "@/lib/listing";
import { isBackendAvailable } from "@/lib/lovable-api";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";

type State =
  | { status: "loading" }
  | { status: "ready"; item: GetItemOutput }
  | { status: "missing" | "failed" | "unavailable" };

export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const photoWidth = Math.min(window.width, READABLE_WIDTH);
  const [state, setState] = useState<State>({ status: "loading" });
  const [photo, setPhoto] = useState(0);
  const { session } = useSession();
  const [liked, setLiked] = useState(false);

  useEffect(() => {
    if (!session || !isBackendAvailable()) {
      setLiked(false);
      return;
    }
    let current = true;
    getItemLiked({ id })
      .then((result) => {
        if (!current) return;
        setLiked(result.liked);
        noteLiked(id, result.liked);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [session, id]);

  const toggleLike = () => {
    if (!session) {
      router.push("/login");
      return;
    }
    const next = !liked;
    // The heart answers at once; a failed save puts it back.
    setLiked(next);
    noteLiked(id, next);
    setItemLiked({ id, liked: next }).catch(() => {
      setLiked(!next);
      noteLiked(id, !next);
    });
  };

  const load = useCallback(async () => {
    if (!isBackendAvailable()) {
      setState({ status: "unavailable" });
      return;
    }
    setState({ status: "loading" });
    try {
      setState({ status: "ready", item: await getItem({ id }) });
    } catch (error) {
      const gone = error instanceof ApiError && (error.status === 404 || error.status === 400);
      setState({ status: gone ? "missing" : "failed" });
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const item = state.status === "ready" ? state.item : null;
  const value = item ? valueRange(item.priceMin, item.priceMax) : null;
  const wants = item ? [...item.wants, ...item.wantsConditions, ...item.wantsPriceRanges] : [];

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="never"
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ paddingBottom: insets.bottom + space.group }}
    >
      {item ? (
        <HeaderActions
          overPhoto
          actions={[
            // Nobody can like their own listing.
            ...((item as { mine?: boolean }).mine === true
              ? []
              : [{ icon: liked ? "heart.fill" : "heart", label: liked ? "Unlike" : "Like", onPress: toggleLike } as const]),
            {
              icon: "square.and.arrow.up",
              label: "Share",
              onPress: () => void Share.share({ message: `${item.name} on SwapsCircle: ${item.webUrl}`, url: item.webUrl }),
            },
          ]}
        />
      ) : null}
      <ZoomTarget style={{ width: photoWidth, height: photoWidth, alignSelf: "center", backgroundColor: c.muted }}>
        {item && item.imageUrls.length > 0 ? (
          <FlatList
            data={item.imageUrls}
            keyExtractor={(url, index) => `${index}-${url}`}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(event) => setPhoto(Math.round(event.nativeEvent.contentOffset.x / photoWidth))}
            renderItem={({ item: url, index }) => (
              <Image
                source={{ uri: url }}
                contentFit="cover"
                transition={200}
                accessibilityLabel={`Photo ${index + 1} of ${item.imageUrls.length}`}
                style={{ width: photoWidth, height: photoWidth }}
              />
            )}
          />
        ) : state.status === "ready" ? (
          <View className="flex-1 items-center justify-center">
            <SymbolView {...symbolProps("photo")} size={40} tintColor={c.mutedForeground} />
          </View>
        ) : null}
      </ZoomTarget>

      {item && item.imageUrls.length > 1 ? (
        <View className="flex-row justify-center gap-stack pt-item" accessibilityLabel={`Photo ${photo + 1} of ${item.imageUrls.length}`}>
          {item.imageUrls.map((url, index) => (
            <View
              key={`${index}-${url}`}
              className={index === photo ? "bg-primary" : "bg-border"}
              style={{ width: 6, height: 6, borderRadius: 3 }}
            />
          ))}
        </View>
      ) : null}

      <View style={{ width: "100%", maxWidth: READABLE_WIDTH, alignSelf: "center" }} className="px-margin pt-margin">
        {state.status === "loading" ? (
          <View className="gap-item">
            <View className="h-[28px] w-3/4 rounded-full bg-muted" />
            <View className="h-[18px] w-1/3 rounded-full bg-muted" />
            <View className="mt-item h-[14px] w-full rounded-full bg-muted" />
            <View className="h-[14px] w-5/6 rounded-full bg-muted" />
          </View>
        ) : null}

        {state.status === "missing" ? (
          <Message title="This listing is gone" body="Its owner took it down or it has been traded." />
        ) : null}
        {state.status === "unavailable" ? (
          <Message title="This listing isn't available here" body="It appears once the app is connected to SwapsCircle." />
        ) : null}
        {state.status === "failed" ? (
          <Message title="This listing didn't load" body="Check your connection and try again.">
            <Button onPress={() => void load()}>Try again</Button>
          </Message>
        ) : null}

        {item ? (
          <>
            <Text accessibilityRole="header" className="text-[28px] font-bold leading-[34px] text-foreground">
              {item.name}
            </Text>
            {value ? (
              <Text className="pt-inline text-[22px] leading-7 text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {value}
              </Text>
            ) : null}
            {item.category || item.subcategory ? (
              <Text className="pt-stack text-[15px] leading-5 text-muted-foreground">
                {[item.category, item.subcategory].filter(Boolean).join(" · ")}
              </Text>
            ) : null}
            {item.description ? (
              <Text className="pt-inset text-[17px] leading-[24px] text-foreground">{item.description}</Text>
            ) : null}

            {wants.length > 0 || item.wantsDescription ? (
              <View className="mt-group rounded-card bg-card p-inset">
                <View className="flex-row items-center gap-stack">
                  <SymbolView {...symbolProps("repeat")} size={20} tintColor={c.primary} />
                  <Text accessibilityRole="header" className="flex-1 text-[17px] font-semibold leading-[22px] text-foreground">
                    Wants in return
                  </Text>
                </View>
                {wants.length > 0 ? (
                  <View className="flex-row flex-wrap gap-stack pt-item">
                    {wants.map((want, index) => (
                      <View key={`${index}-${want}`} className="rounded-full bg-background px-3 py-[6px]">
                        <Text className="text-[15px] leading-5 text-foreground">{want}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                {item.wantsDescription ? (
                  <Text className="pt-item text-[15px] leading-5 text-muted-foreground">{item.wantsDescription}</Text>
                ) : null}
              </View>
            ) : null}
          </>
        ) : null}
      </View>
    </ScrollView>
  );
}

function Message({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <View className="items-center gap-stack py-group">
      <Text accessibilityRole="header" className="text-center text-[22px] font-bold leading-7 text-foreground">
        {title}
      </Text>
      <Text className="text-center text-[15px] leading-5 text-muted-foreground">{body}</Text>
      {children ? <View className="mt-item">{children}</View> : null}
    </View>
  );
}
