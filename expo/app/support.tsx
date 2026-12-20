import { Stack, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogInNotice, Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { listSupportMessages, sendSupportMessage, type ListSupportMessagesOutput } from "@/lib/api.gen";
import { screenHeader } from "@/lib/screen-header";
import { sentLabel } from "@/lib/sent-label";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

type Message = ListSupportMessagesOutput["messages"][number];
// A message shown at once, before the send is confirmed; `failed` keeps it on screen with a way to send again.
type Pending = { key: string; text: string; failed: boolean };

const load = async () => (await listSupportMessages()).messages;

export default function SupportScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  const { state, reload } = useLoaded(load, Boolean(session));
  const [sent, setSent] = useState<Message[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [draft, setDraft] = useState("");

  // Replies from customer service show up each time the page is opened again.
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const deliver = async (entry: Pending) => {
    setPending((list) => list.map((item) => (item.key === entry.key ? { ...item, failed: false } : item)));
    try {
      const message = await sendSupportMessage({ text: entry.text });
      setPending((list) => list.filter((item) => item.key !== entry.key));
      setSent((list) => [message, ...list]);
      // A first message also starts the chat with its greeting, which only a reload brings.
      void reload();
    } catch {
      setPending((list) => list.map((item) => (item.key === entry.key ? { ...item, failed: true } : item)));
    }
  };

  const submit = () => {
    const text = draft.trim();
    if (!text) return;
    const entry: Pending = { key: `${Date.now()}-${pending.length}`, text, failed: false };
    setDraft("");
    setPending((list) => [entry, ...list]);
    void deliver(entry);
  };
  const canSend = draft.trim().length > 0;

  const loaded = state.status === "ready" ? state.data : [];
  const known = new Set(loaded.map((message) => message.id));
  const rows: (Message | Pending)[] = [...pending, ...sent.filter((message) => !known.has(message.id)), ...loaded];

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 88 : 0}
    >
      <Stack.Screen options={screenHeader(c)} />
      {loading ? null : !session ? (
        <LogInNotice title="Log in to contact customer service" body="Your messages and our replies are kept with your account." />
      ) : state.status === "failed" ? (
        <Notice title="Your messages didn't load" body="Check your connection and try again.">
          <Button onPress={() => void reload()}>Try again</Button>
        </Notice>
      ) : state.status === "unavailable" ? (
        <Notice title="Customer service isn't available here" body="It appears once the app is connected to SwapsCircle." />
      ) : (
        <>
          {/* Stays at the top of the page while the messages scroll under it. */}
          <View testID="support-intro" className="items-center gap-[4px] border-b-hairline border-border px-margin pb-item pt-stack">
            <Text accessibilityRole="header" className="text-center text-[22px] font-bold leading-7 text-foreground">
              Customer service
            </Text>
            <Text className="text-center text-[15px] leading-5 text-muted-foreground">
              Ask a question or tell us about a problem. SwapsCircle Support replies here.
            </Text>
          </View>
          <FlatList
            inverted
            data={rows}
            keyExtractor={(row) => ("key" in row ? row.key : row.id)}
            keyboardShouldPersistTaps="handled"
            // The list is upside down, so the end of its content is the top of the page: a short chat starts under the heading.
            contentContainerStyle={{ padding: space.inset, gap: space.stack, flexGrow: 1, justifyContent: "flex-end" }}
            renderItem={({ item }) => {
              const mine = "key" in item || !item.fromSupport;
              const failed = "key" in item && item.failed;
              const sending = "key" in item && !failed;
              const when = "key" in item ? "" : sentLabel(item.sentAt);
              return (
                <View className={`gap-[4px] ${mine ? "items-end" : "items-start"}`}>
                  <View
                    className={`max-w-[80%] rounded-[18px] px-[14px] py-[9px] ${mine ? "bg-primary" : "bg-secondary"} ${sending ? "opacity-60" : ""}`}
                  >
                    <Text className={`text-[17px] leading-[22px] ${mine ? "text-primary-foreground" : "text-foreground"}`}>
                      {item.text}
                    </Text>
                  </View>
                  {when ? <Text className="px-[6px] text-[12px] leading-4 text-muted-foreground">{when}</Text> : null}
                  {failed ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => void deliver(item)}
                      className="min-h-[44px] justify-center active:opacity-70"
                    >
                      <Text className="text-[13px] text-destructive">Not sent. Tap to try again.</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            }}
          />
          <View
            className="flex-row items-end gap-stack border-t-hairline border-border bg-background px-inset pt-stack"
            style={{ paddingBottom: insets.bottom + space.stack }}
          >
            <Input
              value={draft}
              onChangeText={setDraft}
              placeholder="Message customer service"
              accessibilityLabel="Message customer service"
              multiline
              maxLength={2000}
              className="max-h-[120px] flex-1 rounded-[22px]"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send"
              accessibilityState={{ disabled: !canSend }}
              disabled={!canSend}
              onPress={submit}
              className={`h-[44px] w-[44px] items-center justify-center rounded-full bg-primary active:opacity-80 ${canSend ? "" : "opacity-40"}`}
            >
              <SymbolView {...symbolProps("arrow.up")} size={20} tintColor={c.primaryForeground} />
            </Pressable>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}
