import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { cancelTradeRequest, getTradeDetails, type GetTradeDetailsOutput } from "@/lib/api.gen";
import { symbolProps } from "@/lib/symbols";
import { hairline, space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

type Item = GetTradeDetailsOutput["theirItems"][number];

// How far a trade has got, in the app's words; a status this build doesn't know shows nothing.
const STATUS: Partial<Record<string, string>> = {
  accepted: "Accepted",
  completed: "Trade completed",
  rejected: "Trade request cancelled",
};

// What a trade chat is about: the items on each side, opened from the chat's trade button.
export function TradeDetails({ id }: { id: string }) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const load = useCallback(() => getTradeDetails({ id }), [id]);
  const { state, reload } = useLoaded(load, true);
  // Cancelling asks first: it can't be undone.
  const [asking, setAsking] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelFailed, setCancelFailed] = useState(false);
  const cancel = async () => {
    setAsking(false);
    setCancelling(true);
    setCancelFailed(false);
    try {
      await cancelTradeRequest({ id });
    } catch {
      setCancelFailed(true);
    }
    await reload();
    setCancelling(false);
  };

  if (state.status === "loading") {
    return (
      <View className="gap-margin p-inset">
        {Array.from({ length: 3 }, (_, i) => (
          <View key={i} className="flex-row items-center gap-item">
            <View className="h-[64px] w-[64px] rounded-[12px] bg-muted" />
            <View className="h-[14px] w-2/5 rounded-full bg-muted" />
          </View>
        ))}
      </View>
    );
  }
  if (state.status === "failed") {
    return (
      <Notice title="The trade details didn't load" body="Check your connection and try again.">
        <Button onPress={() => void reload()}>Try again</Button>
      </Notice>
    );
  }
  if (state.status !== "ready") {
    return <Notice title="Trade details aren't available here" body="They appear once the app is connected to SwapsCircle." />;
  }
  const { theirItems, myItems, status, otherName } = state.data;
  // Read loosely: an older saved backend doesn't say whether the request can be cancelled.
  const canCancel = (state.data as { canCancel?: boolean }).canCancel === true;
  if (theirItems.length === 0 && myItems.length === 0) {
    return <Notice title="No items in this chat" body="Items appear here when a trade is suggested." />;
  }
  // Read loosely: an older saved backend doesn't say who has accepted.
  const { youAccepted, otherAccepted } = state.data as { youAccepted?: boolean; otherAccepted?: boolean };
  // While a trade waits, the line says who has accepted so far; nothing shows until someone has.
  const accepted =
    status !== "pending"
      ? undefined
      : youAccepted && otherAccepted
        ? "Both of you accepted"
        : youAccepted
          ? `You accepted · Waiting for ${otherName}`
          : otherAccepted
            ? `${otherName} accepted · Waiting for you`
            : undefined;
  const label = accepted ?? (status ? STATUS[status] : undefined);
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
    <ScrollView
      testID="trade-details"
      style={{ flex: 1 }}
      contentContainerStyle={{
        padding: space.inset,
        paddingBottom: canCancel || label ? space.inset : insets.bottom + space.inset,
        gap: space.margin,
      }}
    >
      <Side title={`${otherName}'s items`} items={theirItems} />
      <View className="h-hairline bg-border" />
      <Side title="Your items" items={myItems} />
      <Modal visible={asking} transparent animationType="fade" onRequestClose={() => setAsking(false)} statusBarTranslucent>
        <View className="flex-1 items-center justify-center bg-black/50 px-margin">
          <Pressable testID="popup-backdrop" accessibilityLabel="Close" onPress={() => setAsking(false)} className="absolute inset-0" />
          <View
            testID="cancel-trade-prompt"
            accessibilityViewIsModal
            className="w-full max-w-[340px] gap-stack rounded-[20px] bg-card p-margin"
          >
            <Text accessibilityRole="header" className="text-[20px] font-bold leading-[25px] text-foreground">
              Cancel trade request?
            </Text>
            <Text className="pb-stack text-[15px] leading-5 text-muted-foreground">
              {`${otherName} will see that you cancelled it. This can't be undone.`}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Yes, cancel"
              onPress={() => void cancel()}
              className="min-h-[50px] items-center justify-center rounded-control bg-destructive px-4 active:opacity-90"
            >
              <Text className="text-[17px] font-semibold text-destructive-foreground">Yes, cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Keep trade"
              onPress={() => setAsking(false)}
              className="min-h-[44px] items-center justify-center rounded-control px-4 active:opacity-60"
            >
              <Text className="text-[16px] font-semibold leading-[21px] text-foreground">Keep trade</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
      {canCancel || label ? (
        // Pinned to the bottom, under a line: how far the trade has got, then the cancel button. The items scroll above it.
        <View
          className="gap-stack"
          style={{
            paddingHorizontal: space.inset,
            paddingTop: space.item,
            paddingBottom: insets.bottom + space.item,
            borderTopWidth: hairline,
            borderTopColor: c.border,
          }}
        >
          {label ? (
            // The same size and shape as the cancel button, so the bottom of the screen always looks the same.
            <View
              testID="trade-status"
              className={`min-h-[50px] flex-row items-center gap-stack rounded-control bg-secondary px-4 ${status === "completed" ? "" : "justify-center"}`}
            >
              {accepted ? <SymbolView {...symbolProps("checkmark.circle")} size={20} tintColor={c.primary} /> : null}
              <Text
                numberOfLines={2}
                className={`text-[17px] font-semibold leading-[22px] text-foreground ${status === "completed" ? "flex-1" : "shrink text-center"}`}
              >
                {label}
              </Text>
              {/* A finished trade links to its place in the trade history, where its reviews are. */}
              {status === "completed" ? (
                <Pressable
                  testID="trade-history-link"
                  accessibilityRole="link"
                  accessibilityLabel="View trade"
                  onPress={() => router.push("/trade-history")}
                  className="min-h-[44px] min-w-[44px] flex-row items-center gap-[4px] active:opacity-60"
                >
                  <Text className="text-[14px] font-semibold leading-5 text-primary">View trade</Text>
                  <SymbolView {...symbolProps("arrow.up.right")} size={14} tintColor={c.primary} />
                </Pressable>
              ) : null}
            </View>
          ) : null}
          {canCancel ? (
          <Pressable
            testID="cancel-trade"
            accessibilityRole="button"
            accessibilityLabel="Cancel request"
            disabled={cancelling}
            onPress={() => setAsking(true)}
            className="min-h-[50px] items-center justify-center rounded-control bg-destructive/15 px-4 active:opacity-70"
          >
            <Text className="text-[17px] font-semibold text-destructive">
              {cancelling ? "Cancelling…" : "Cancel request"}
            </Text>
          </Pressable>
          ) : null}
          {cancelFailed ? (
            <Text className="text-center text-[14px] leading-5 text-muted-foreground">
              The request wasn't cancelled. Check your connection and try again.
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Side({ title, items }: { title: string; items: Item[] }) {
  const c = useThemeColors();
  return (
    <View className="gap-stack">
      <Text accessibilityRole="header" className="text-[17px] font-semibold leading-[22px] text-foreground">
        {title}
      </Text>
      {items.length === 0 ? (
        <Text className="text-[15px] leading-5 text-muted-foreground">None yet</Text>
      ) : (
        items.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={item.name}
            onPress={() => router.push(`/item/${item.id}`)}
            className="min-h-[64px] flex-row items-center gap-item active:opacity-70"
          >
            <Image
              source={item.imageUrl ? { uri: item.imageUrl } : undefined}
              contentFit="cover"
              style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: c.muted }}
            />
            <Text numberOfLines={2} className="flex-1 text-[17px] leading-[22px] text-foreground">
              {item.name}
            </Text>
          </Pressable>
        ))
      )}
    </View>
  );
}
