import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import type { GetTradeDetailsOutput } from "@/lib/api.gen";
// The real calls, except in a sample chat, which answers from the phone and saves nothing.
import { acceptTrade, cancelTradeRequest, getTradeDetails, isSampleChat, rejectTrade, takeBackTradeAcceptance } from "@/lib/sample-chats";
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

type Step = "accept" | "finalize" | "reject" | "take-back" | "cancel";

// What each are-you-sure pop-up says, worded as the website words it.
const ASK: Record<Step, { title: string; body: (name: string) => string; yes: string; no: string; danger: boolean }> = {
  accept: {
    title: "Accept this trade?",
    body: (name) => `The trade completes once ${name} accepts too. Until then you can take it back.`,
    yes: "Yes, accept",
    no: "Not yet",
    danger: false,
  },
  finalize: {
    title: "Finalize this trade?",
    body: (name) => `${name} has already accepted, so this completes the trade. This can't be undone.`,
    yes: "Yes, finalize",
    no: "Not yet",
    danger: false,
  },
  reject: {
    title: "Reject this trade?",
    body: (name) => `${name} will see that you rejected it. This can't be undone.`,
    yes: "Yes, reject",
    no: "Keep trade",
    danger: true,
  },
  "take-back": {
    title: "Take back your acceptance?",
    body: (name) => `${name} will see that you took it back. You can accept again later.`,
    yes: "Yes, take it back",
    no: "Stay accepted",
    danger: true,
  },
  cancel: {
    title: "Cancel trade request?",
    body: (name) => `${name} will see that you cancelled it. This can't be undone.`,
    yes: "Yes, cancel",
    no: "Keep trade",
    danger: true,
  },
};

// What a trade chat is about: the items on each side, opened from the chat's trade button.
// `onChanged` runs after the trade moves on, so the chat can show the note that was added to it.
export function TradeDetails({ id, onChanged }: { id: string; onChanged?: () => void }) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const load = useCallback(() => getTradeDetails({ id }), [id]);
  const { state, reload } = useLoaded(load, true);
  // Every action asks first.
  const [asking, setAsking] = useState<Step | null>(null);
  const [working, setWorking] = useState<Step | null>(null);
  const [failed, setFailed] = useState(false);
  const run = async (step: Step) => {
    setAsking(null);
    setWorking(step);
    setFailed(false);
    try {
      if (step === "accept" || step === "finalize") await acceptTrade({ id });
      else if (step === "reject") await rejectTrade({ id });
      else if (step === "take-back") await takeBackTradeAcceptance({ id });
      else await cancelTradeRequest({ id });
      onChanged?.();
    } catch {
      setFailed(true);
    }
    await reload();
    setWorking(null);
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
  // Read loosely: an older saved backend doesn't say who has accepted or what the signed-in person may do.
  const { youAccepted, otherAccepted, ...may } = state.data as {
    youAccepted?: boolean;
    otherAccepted?: boolean;
    canCancel?: boolean;
    canRespond?: boolean;
    canTakeBack?: boolean;
  };
  const canRespond = may.canRespond === true;
  const canTakeBack = !canRespond && may.canTakeBack === true;
  // Once the other person has accepted, the sender answers with Reject or Finalize instead of cancelling.
  const canCancel = !canRespond && !canTakeBack && may.canCancel === true;
  if (theirItems.length === 0 && myItems.length === 0) {
    return <Notice title="No items in this chat" body="Items appear here when a trade is suggested." />;
  }
  // While a trade waits, the line says who has accepted so far; nothing shows until someone has.
  const acceptedParts: [string, string?] | undefined =
    status !== "pending"
      ? undefined
      : youAccepted && otherAccepted
        ? ["Both of you accepted"]
        : youAccepted
          ? ["You accepted", `Waiting for ${otherName}`]
          : otherAccepted
            ? [`${otherName} accepted`, "Waiting for you"]
            : undefined;
  const accepted = acceptedParts?.[0];
  const waiting = acceptedParts?.[1];
  const label = accepted ?? (status ? STATUS[status] : undefined);
  // Taking an acceptance back is a small undo button at the end of the accepted line, on the same row.
  const takeBackInline = canTakeBack && Boolean(label);
  const hasFooter = Boolean(label) || canRespond || canTakeBack || canCancel;
  const ask = asking ? ASK[asking] : null;
  const busy = working !== null;
  const yes: Step = otherAccepted ? "finalize" : "accept";
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
    <ScrollView
      testID="trade-details"
      style={{ flex: 1 }}
      contentContainerStyle={{
        padding: space.inset,
        paddingBottom: hasFooter ? space.inset : insets.bottom + space.inset,
        gap: space.margin,
      }}
    >
      <Side title={`${otherName}'s items`} items={theirItems} />
      <View className="h-hairline bg-border" />
      <Side title="Your items" items={myItems} />
      <Modal visible={ask !== null} transparent animationType="fade" onRequestClose={() => setAsking(null)} statusBarTranslucent>
        <View className="flex-1 items-center justify-center bg-black/50 px-margin">
          <Pressable testID="popup-backdrop" accessibilityLabel="Close" onPress={() => setAsking(null)} className="absolute inset-0" />
          {ask && asking ? (
            <View
              testID="trade-prompt"
              accessibilityViewIsModal
              className="w-full max-w-[340px] gap-stack rounded-[20px] bg-card p-margin"
            >
              <Text accessibilityRole="header" className="text-[20px] font-bold leading-[25px] text-foreground">
                {ask.title}
              </Text>
              <Text className="pb-stack text-[15px] leading-5 text-muted-foreground">{ask.body(otherName)}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={ask.yes}
                onPress={() => void run(asking)}
                className={`min-h-[50px] items-center justify-center rounded-control px-4 active:opacity-90 ${ask.danger ? "bg-destructive" : "bg-primary"}`}
              >
                <Text className={`text-[17px] font-semibold ${ask.danger ? "text-destructive-foreground" : "text-primary-foreground"}`}>
                  {ask.yes}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={ask.no}
                onPress={() => setAsking(null)}
                className="min-h-[44px] items-center justify-center rounded-control px-4 active:opacity-60"
              >
                <Text className="text-[16px] font-semibold leading-[21px] text-foreground">{ask.no}</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </Modal>
    </ScrollView>
      {hasFooter ? (
        // Pinned to the bottom, under a line: how far the trade has got, then what you can do about it. The items scroll above it.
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
            // The same size and shape as the buttons, so the bottom of the screen always looks the same.
            <View
              testID="trade-status"
              className={`min-h-[50px] flex-row items-center gap-stack rounded-control bg-secondary px-4 ${status === "completed" || takeBackInline ? "" : "justify-center"}`}
            >
              {accepted ? <SymbolView {...symbolProps("checkmark.circle")} size={20} tintColor={c.primary} /> : null}
              <Text
                numberOfLines={2}
                className={`text-[17px] font-semibold leading-[22px] text-foreground ${status === "completed" || takeBackInline ? "flex-1" : "shrink text-center"}`}
              >
                {label}
                {waiting ? <Text className="text-[13px] font-normal text-muted-foreground">{`  ${waiting}`}</Text> : null}
              </Text>
              {takeBackInline ? (
                <Pressable
                  testID="take-back-trade"
                  accessibilityRole="button"
                  accessibilityLabel="Take it back"
                  disabled={busy}
                  onPress={() => setAsking("take-back")}
                  className="-mr-2 min-h-[44px] min-w-[44px] items-center justify-center rounded-full active:opacity-60"
                  style={{ opacity: working === "take-back" ? 0.5 : 1 }}
                >
                  <SymbolView {...symbolProps("arrow.uturn.backward")} size={20} tintColor={c.foreground} />
                </Pressable>
              ) : null}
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
          {canRespond ? (
            <View className="flex-row gap-stack">
              <Pressable
                testID="reject-trade"
                accessibilityRole="button"
                accessibilityLabel="Reject"
                disabled={busy}
                onPress={() => setAsking("reject")}
                className="min-h-[50px] flex-1 items-center justify-center rounded-control bg-destructive/15 px-4 active:opacity-70"
              >
                <Text className="text-[17px] font-semibold text-destructive">{working === "reject" ? "Rejecting…" : "Reject"}</Text>
              </Pressable>
              <Pressable
                testID="accept-trade"
                accessibilityRole="button"
                accessibilityLabel={yes === "finalize" ? "Finalize" : "Accept"}
                disabled={busy}
                onPress={() => setAsking(yes)}
                className="min-h-[50px] flex-1 items-center justify-center rounded-control bg-primary px-4 active:opacity-90"
              >
                <Text className="text-[17px] font-semibold text-primary-foreground">
                  {working === "finalize" ? "Finalizing…" : working === "accept" ? "Accepting…" : yes === "finalize" ? "Finalize" : "Accept"}
                </Text>
              </Pressable>
            </View>
          ) : null}
          {canTakeBack && !takeBackInline ? (
            <Pressable
              testID="take-back-trade"
              accessibilityRole="button"
              accessibilityLabel="Take it back"
              disabled={busy}
              onPress={() => setAsking("take-back")}
              className="min-h-[50px] items-center justify-center rounded-control border border-border px-4 active:opacity-70"
            >
              <Text className="text-[17px] font-semibold text-foreground">{working === "take-back" ? "Taking it back…" : "Take it back"}</Text>
            </Pressable>
          ) : null}
          {canCancel ? (
            <Pressable
              testID="cancel-trade"
              accessibilityRole="button"
              accessibilityLabel="Cancel request"
              disabled={busy}
              onPress={() => setAsking("cancel")}
              className="min-h-[50px] items-center justify-center rounded-control bg-destructive/15 px-4 active:opacity-70"
            >
              <Text className="text-[17px] font-semibold text-destructive">{working === "cancel" ? "Cancelling…" : "Cancel request"}</Text>
            </Pressable>
          ) : null}
          {failed ? (
            <Text className="text-center text-[14px] leading-5 text-muted-foreground">
              That didn't go through. Check your connection and try again.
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
            // A sample chat's items are made up, so there is no listing to open.
            disabled={isSampleChat(item.id)}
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
