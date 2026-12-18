import { Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { listMessages, sendMessage, type ListMessagesOutput } from "@/lib/api.gen";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

type Message = ListMessagesOutput["messages"][number];
// A message shown at once, before the send is confirmed; `failed` keeps it on screen with a way to send again.
type Pending = { key: string; text: string; failed: boolean };

export default function ChatScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const load = useCallback(async () => (await listMessages({ id })).messages, [id]);
  const { state, reload } = useLoaded(load, Boolean(session));
  const [sent, setSent] = useState<Message[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [draft, setDraft] = useState("");

  const deliver = async (entry: Pending) => {
    setPending((list) => list.map((item) => (item.key === entry.key ? { ...item, failed: false } : item)));
    try {
      const message = await sendMessage({ id, text: entry.text });
      setPending((list) => list.filter((item) => item.key !== entry.key));
      setSent((list) => [message, ...list]);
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

  const loaded = state.status === "ready" ? state.data : [];
  const known = new Set(loaded.map((message) => message.id));
  const rows: (Message | Pending)[] = [...pending, ...sent.filter((message) => !known.has(message.id)), ...loaded];

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 88 : 0}
    >
      <Stack.Screen
        options={{
          headerShown: true,
          title: name ?? "Chat",
          headerShadowVisible: false,
          headerBackButtonDisplayMode: "minimal",
          headerStyle: Platform.OS === "web" ? { backgroundColor: c.background } : undefined,
          contentStyle: { backgroundColor: c.background },
        }}
      />
      {state.status === "failed" ? (
        <Notice title="This chat didn't load" body="Check your connection and try again.">
          <Button onPress={() => void reload()}>Try again</Button>
        </Notice>
      ) : state.status === "unavailable" ? (
        <Notice title="This chat isn't available here" body="It appears once the app is connected to SwapsCircle." />
      ) : (
        <FlatList
          inverted
          data={rows}
          keyExtractor={(row) => ("key" in row ? row.key : row.id)}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: space.inset, gap: space.stack }}
          renderItem={({ item }) => {
            const mine = "key" in item || item.mine;
            const failed = "key" in item && item.failed;
            return (
              <View className={mine ? "items-end" : "items-start"}>
                <View
                  className={`max-w-[80%] rounded-[18px] px-[14px] py-[9px] ${mine ? "bg-primary" : "bg-secondary"} ${"key" in item && !failed ? "opacity-60" : ""}`}
                >
                  <Text className={`text-[17px] leading-[22px] ${mine ? "text-primary-foreground" : "text-foreground"}`}>
                    {item.text}
                  </Text>
                </View>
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
      )}
      <View
        className="flex-row items-end gap-stack border-t-hairline border-border bg-background px-inset pt-stack"
        style={{ paddingBottom: insets.bottom + space.stack }}
      >
        <Input
          value={draft}
          onChangeText={setDraft}
          placeholder="Message"
          accessibilityLabel="Message"
          multiline
          className="max-h-[120px] flex-1 rounded-[22px]"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: draft.trim().length === 0 }}
          disabled={draft.trim().length === 0}
          onPress={submit}
          className={`h-[44px] w-[44px] items-center justify-center rounded-full bg-primary active:opacity-80 ${draft.trim().length === 0 ? "opacity-40" : ""}`}
        >
          <SymbolView {...symbolProps("arrow.up")} size={20} tintColor={c.primaryForeground} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
