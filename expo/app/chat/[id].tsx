import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/app/Avatar";
import { Notice } from "@/components/app/Notice";
import { TradeDetails } from "@/components/app/TradeDetails";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  getTradeDetails,
  listMessages,
  sendMessage,
  type ListMessagesOutput,
} from "@/lib/api.gen";
import {
  pickPhoto,
  photoPickerAvailable,
  type PickedPhoto,
} from "@/lib/photo-picker";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

type Message = ListMessagesOutput["messages"][number];
// A message shown at once, before the send is confirmed; `failed` keeps it on screen with a way to send again.
type Pending = {
  key: string;
  text: string;
  photo: PickedPhoto | null;
  failed: boolean;
};
// The text the website stores for a photo-only message; the photos stand in for it here.
const PHOTO_ONLY = /^Sent \d+ images?$/;

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
// When a message was sent, such as "Dec 18, 2026 2:41 AM": always 12-hour, in the phone's own time zone.
function sentLabel(sentAt: string | null): string {
  const at = sentAt ? new Date(sentAt) : null;
  if (!at || Number.isNaN(at.getTime())) return "";
  const minutes = String(at.getMinutes()).padStart(2, "0");
  return `${MONTHS[at.getMonth()]} ${at.getDate()}, ${at.getFullYear()} ${at.getHours() % 12 || 12}:${minutes} ${at.getHours() < 12 ? "AM" : "PM"}`;
}

export default function ChatScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const load = useCallback(
    async () => (await listMessages({ id })).messages,
    [id],
  );
  const { state, reload } = useLoaded(load, Boolean(session));
  const [sent, setSent] = useState<Message[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [draft, setDraft] = useState("");
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [photoNote, setPhotoNote] = useState<string | null>(null);
  // The info button swaps the chat for what is being traded, and back.
  const [details, setDetails] = useState(false);
  // The heading's picture and name; the name passed in shows at once, with its first letter until the picture arrives.
  const [person, setPerson] = useState<{
    name: string;
    avatarUrl: string | null;
    userId: string | null;
  }>({
    name: name ?? "Chat",
    avatarUrl: null,
    userId: null,
  });
  // The first item on each side, shown in the button that opens the trade details.
  const [photos, setPhotos] = useState<{
    theirs: string | null;
    mine: string | null;
  }>({ theirs: null, mine: null });
  useEffect(() => {
    if (!session) return;
    let current = true;
    getTradeDetails({ id })
      // Read loosely: an older saved backend sends no picture or person.
      .then((trade) => {
        const loose = trade as {
          otherAvatarUrl?: string | null;
          otherUserId?: string | null;
        };
        if (current)
          setPerson({
            name: trade.otherName,
            avatarUrl: loose.otherAvatarUrl ?? null,
            userId: loose.otherUserId ?? null,
          });
        if (current)
          setPhotos({
            theirs: trade.theirItems[0]?.imageUrl ?? null,
            mine: trade.myItems[0]?.imageUrl ?? null,
          });
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [id, session]);

  const deliver = async (entry: Pending) => {
    setPending((list) =>
      list.map((item) =>
        item.key === entry.key ? { ...item, failed: false } : item,
      ),
    );
    try {
      const message = await sendMessage({
        id,
        ...(entry.text ? { text: entry.text } : {}),
        ...(entry.photo ? { photos: [entry.photo.base64] } : {}),
      });
      setPending((list) => list.filter((item) => item.key !== entry.key));
      setSent((list) => [message, ...list]);
    } catch {
      setPending((list) =>
        list.map((item) =>
          item.key === entry.key ? { ...item, failed: true } : item,
        ),
      );
    }
  };

  const submit = () => {
    const text = draft.trim();
    if (!text && !photo) return;
    const entry: Pending = {
      key: `${Date.now()}-${pending.length}`,
      text,
      photo,
      failed: false,
    };
    setDraft("");
    setPhoto(null);
    setPhotoNote(null);
    setPending((list) => [entry, ...list]);
    void deliver(entry);
  };

  const addPhoto = async () => {
    if (!photoPickerAvailable) {
      setPhotoNote("Update SwapsCircle to send photos.");
      return;
    }
    try {
      const picked = await pickPhoto();
      if (picked) setPhoto(picked);
      setPhotoNote(null);
    } catch {
      setPhotoNote("That photo couldn't be added. Try another one.");
    }
  };
  const canSend = draft.trim().length > 0 || photo !== null;

  const loaded = state.status === "ready" ? state.data : [];
  const known = new Set(loaded.map((message) => message.id));
  const rows: (Message | Pending)[] = [
    ...pending,
    ...sent.filter((message) => !known.has(message.id)),
    ...loaded,
  ];

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 88 : 0}
    >
      <Stack.Screen
        options={{
          headerShown: true,
          title: person.name,
          headerTitle: () => (
            // The heading opens their profile; a support chat has no profile to open.
            <Pressable
              testID="chat-person"
              accessibilityRole={person.userId ? "button" : undefined}
              accessibilityLabel={
                person.userId ? `${person.name}'s profile` : undefined
              }
              disabled={!person.userId}
              onPress={() => {
                if (person.userId)
                  router.push({
                    pathname: "/user/[id]",
                    params: {
                      id: person.userId,
                      name: person.name,
                      from: "chat",
                    },
                  });
              }}
              className="min-h-[44px] flex-row items-center gap-stack active:opacity-60"
            >
              <Avatar name={person.name} url={person.avatarUrl} size={32} />
              <Text
                className="text-[17px] font-semibold leading-[22px] text-foreground"
                numberOfLines={1}
              >
                {person.name}
              </Text>
            </Pressable>
          ),
          headerShadowVisible: false,
          headerBackButtonDisplayMode: "minimal",
          headerStyle:
            Platform.OS === "web"
              ? { backgroundColor: c.background }
              : undefined,
          contentStyle: { backgroundColor: c.background },
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={details ? "Back to chat" : "Trade details"}
              accessibilityState={{ selected: details }}
              onPress={() => setDetails((on) => !on)}
              testID="trade-details-button"
              className={`min-h-[44px] flex-row items-center gap-inline rounded-full border border-border py-[5px] pl-[5px] pr-[10px] active:opacity-60 ${details ? "bg-primary" : "bg-secondary"}`}
            >
              {/* The items being traded, as in the Messages list: theirs, with yours on its corner. */}
              {photos.theirs ? (
                <View style={{ width: 32, height: 32, marginRight: photos.mine ? 4 : 0 }}>
                  <Image
                    source={{ uri: photos.theirs }}
                    contentFit="cover"
                    testID="trade-button-their-photo"
                    style={{ width: 32, height: 32, borderRadius: 16 }}
                  />
                  {photos.mine ? (
                    <Image
                      source={{ uri: photos.mine }}
                      contentFit="cover"
                      testID="trade-button-my-photo"
                      style={{
                        position: "absolute",
                        right: -5,
                        bottom: -3,
                        width: 18,
                        height: 18,
                        borderRadius: 9,
                        borderWidth: 2,
                        borderColor: details ? c.primary : c.secondary,
                      }}
                    />
                  ) : null}
                </View>
              ) : null}
              {/* The small "i" keeps it reading as a button: filled blue while the details show. */}
              <SymbolView
                {...symbolProps("info.circle")}
                size={18}
                tintColor={details ? c.primaryForeground : c.foreground}
              />
            </Pressable>
          ),
        }}
      />
      {details ? (
        <View className="flex-1">
          <TradeDetails id={id} />
        </View>
      ) : state.status === "failed" ? (
        <Notice
          title="This chat didn't load"
          body="Check your connection and try again."
        >
          <Button onPress={() => void reload()}>Try again</Button>
        </Notice>
      ) : state.status === "unavailable" ? (
        <Notice
          title="This chat isn't available here"
          body="It appears once the app is connected to SwapsCircle."
        />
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
            const sending = "key" in item && !failed;
            const photos =
              "key" in item
                ? item.photo
                  ? [item.photo.uri]
                  : []
                : item.imageUrls;
            const text =
              photos.length > 0 && PHOTO_ONLY.test(item.text) ? "" : item.text;
            const when = "key" in item ? "" : sentLabel(item.sentAt);
            return (
              <View
                className={`gap-[4px] ${mine ? "items-end" : "items-start"}`}
              >
                {photos.map((uri) => (
                  <Image
                    key={uri}
                    source={{ uri }}
                    contentFit="cover"
                    accessibilityLabel="Photo"
                    style={{
                      width: 220,
                      height: 220,
                      borderRadius: 18,
                      backgroundColor: c.muted,
                      opacity: sending ? 0.6 : 1,
                    }}
                  />
                ))}
                {text ? (
                  <View
                    className={`max-w-[80%] rounded-[18px] px-[14px] py-[9px] ${mine ? "bg-primary" : "bg-secondary"} ${sending ? "opacity-60" : ""}`}
                  >
                    <Text
                      className={`text-[17px] leading-[22px] ${mine ? "text-primary-foreground" : "text-foreground"}`}
                    >
                      {text}
                    </Text>
                  </View>
                ) : null}
                {when ? (
                  <Text
                    testID="message-date"
                    className="px-[6px] text-[12px] leading-4 text-muted-foreground"
                  >
                    {when}
                  </Text>
                ) : null}
                {failed ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void deliver(item)}
                    className="min-h-[44px] justify-center active:opacity-70"
                  >
                    <Text className="text-[13px] text-destructive">
                      Not sent. Tap to try again.
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            );
          }}
        />
      )}
      {details ? null : (
        <View
          className="border-t-hairline border-border bg-background px-inset pt-stack"
          style={{ paddingBottom: insets.bottom + space.stack }}
        >
          {photo ? (
            <View className="flex-row items-center gap-stack pb-stack">
              <Image
                source={{ uri: photo.uri }}
                contentFit="cover"
                accessibilityLabel="Photo to send"
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 12,
                  backgroundColor: c.muted,
                }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
                onPress={() => setPhoto(null)}
                className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
              >
                <SymbolView
                  {...symbolProps("xmark.circle")}
                  size={24}
                  tintColor={c.mutedForeground}
                />
              </Pressable>
            </View>
          ) : null}
          {photoNote ? (
            <Text className="pb-stack text-[13px] leading-[18px] text-muted-foreground">
              {photoNote}
            </Text>
          ) : null}
          <View className="flex-row items-end gap-stack">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add photo"
              onPress={() => void addPhoto()}
              className={`h-[44px] w-[44px] items-center justify-center rounded-full active:opacity-60 ${photoPickerAvailable ? "" : "opacity-40"}`}
            >
              <SymbolView
                {...symbolProps("photo")}
                size={24}
                tintColor={c.foreground}
              />
            </Pressable>
            <Input
              value={draft}
              onChangeText={setDraft}
              placeholder="Message"
              accessibilityLabel="Message"
              // The cursor starts in the message box, so typing can begin as soon as the chat opens.
              autoFocus
              multiline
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
              <SymbolView
                {...symbolProps("arrow.up")}
                size={20}
                tintColor={c.primaryForeground}
              />
            </Pressable>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
