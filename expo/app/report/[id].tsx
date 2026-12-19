import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/app/Avatar";
import { Chip } from "@/components/app/Chip";
import { Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ApiError, reportItem, reportUser, type ReportItemInput } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { screenHeader } from "@/lib/screen-header";
import { space, useThemeColors } from "@/lib/theme";

type Reason = ReportItemInput["reason"];
// The same reasons, in the same words, as the website's report form.
const REASONS: { value: Reason; label: string }[] = [
  { value: "inappropriate_content", label: "Inappropriate Content" },
  { value: "spam", label: "Spam" },
  { value: "harassment", label: "Harassment" },
  { value: "fraud", label: "Fraud/Scam" },
  { value: "fake_profile", label: "Fake Profile" },
  { value: "other", label: "Other" },
];
// On a profile, the reasons about the person come first.
const PERSON_ORDER: Reason[] = ["fake_profile", "harassment", "fraud", "spam", "inappropriate_content", "other"];
const PERSON_REASONS = PERSON_ORDER.map((value) => REASONS.find((option) => option.value === value)!);
const MAX = 500;

// Reporting a listing, or a person from their profile, to SwapsCircle's admins: a reason and a description, as on the website.
export default function ReportScreen() {
  const { id, name, kind, avatar } = useLocalSearchParams<{ id: string; name?: string; kind?: string; avatar?: string }>();
  const person = kind === "user";
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<Reason | null>(null);
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const send = async () => {
    if (sending) return;
    if (!reason) return setProblem("Choose a reason for the report.");
    if (!details.trim()) return setProblem(person ? "Describe what is wrong with this profile." : "Describe what is wrong with this item.");
    setSending(true);
    setProblem(null);
    try {
      await (person ? reportUser : reportItem)({ id, reason, details: details.trim() });
      setSent(true);
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      setProblem(
        status === 401
          ? person
            ? "Log in to report this person."
            : "Log in to report this item."
          : status === 404
            ? person
              ? "This profile is no longer available."
              : "This listing is no longer available."
            : "Your report wasn't sent. Check your connection and try again.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Stack.Screen options={screenHeader(c)} />
      {sent ? (
        <Notice title="Report sent" body="Thank you. We'll review it soon.">
          <Button onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}>Done</Button>
        </Notice>
      ) : (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: space.margin, paddingTop: space.stack, paddingBottom: insets.bottom + space.group }}
        >
          <View style={readable} className="gap-inset">
            {person ? (
              <View className="flex-row items-center gap-stack">
                <Avatar name={name || "SwapsCircle member"} url={avatar || null} size={48} />
                <Text accessibilityRole="header" numberOfLines={2} className="flex-1 text-[22px] font-bold leading-7 text-foreground">
                  {name || "SwapsCircle member"}
                </Text>
              </View>
            ) : name ? (
              <Text accessibilityRole="header" className="text-[22px] font-bold leading-7 text-foreground">
                {name}
              </Text>
            ) : null}
            <View className="gap-stack">
              <Text className="text-[15px] font-semibold leading-5 text-foreground">Reason</Text>
              <View className="flex-row flex-wrap gap-stack">
                {(person ? PERSON_REASONS : REASONS).map((option) => (
                  <Chip
                    key={option.value}
                    label={option.label}
                    selected={reason === option.value}
                    onPress={() => {
                      setProblem(null);
                      setReason(option.value);
                    }}
                  />
                ))}
              </View>
            </View>
            <View className="gap-stack">
              <Text className="text-[15px] font-semibold leading-5 text-foreground">Description</Text>
              <Input
                accessibilityLabel="Description"
                value={details}
                onChangeText={(text) => {
                  setProblem(null);
                  setDetails(text.slice(0, MAX));
                }}
                multiline
                maxLength={MAX}
                textAlignVertical="top"
                className="min-h-[120px]"
              />
              <Text className="text-right text-[13px] leading-[18px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {details.length}/{MAX}
              </Text>
            </View>
            {problem ? (
              <Text accessibilityLiveRegion="polite" className="text-[15px] leading-5 text-destructive">
                {problem}
              </Text>
            ) : null}
            <Button onPress={() => void send()} disabled={sending} className={sending ? "opacity-50" : undefined}>
              {sending ? "Sending…" : "Send report"}
            </Button>
          </View>
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}
