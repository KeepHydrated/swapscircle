import { router, Stack } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogInNotice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { deleteMyAccount } from "@/lib/api.gen";
import { forgetLikes } from "@/lib/liked-store";
import { screenHeader } from "@/lib/screen-header";
import { signOut, useSession } from "@/lib/supabase-auth";
import { space, useThemeColors } from "@/lib/theme";

export default function DeleteAccountScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const erase = async () => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await deleteMyAccount();
    } catch {
      setProblem("Your account wasn't deleted. Check your connection and try again.");
      setBusy(false);
      return;
    }
    forgetLikes();
    // The account is gone, so signing out can only clear what the phone remembers.
    await signOut().catch(() => undefined);
    router.dismissTo("/");
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.group, gap: space.item, flexGrow: 1 }}
    >
      <Stack.Screen options={screenHeader(c, "Delete account")} />
      {loading ? null : !session ? (
        <LogInNotice title="Log in to delete your account" body="Only you can delete your account." />
      ) : (
        <>
          <Text accessibilityRole="header" className="text-[22px] font-bold leading-7 text-foreground">
            Delete your account?
          </Text>
          <Text className="text-[17px] leading-[22px] text-foreground">
            Your profile, listings, likes, messages and trades are removed for good. This can't be undone.
          </Text>
          {problem ? (
            <Text accessibilityLiveRegion="polite" className="text-[15px] leading-5 text-destructive">
              {problem}
            </Text>
          ) : null}
          {sure ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: busy, busy }}
                disabled={busy}
                onPress={() => void erase()}
                className="mt-stack min-h-[50px] flex-row items-center justify-center rounded-control bg-destructive px-4 active:opacity-90"
              >
                {busy ? (
                  <ActivityIndicator color={c.destructiveForeground} />
                ) : (
                  <Text className="text-[17px] font-semibold text-destructive-foreground">Yes, delete it forever</Text>
                )}
              </Pressable>
              <Button variant="ghost" disabled={busy} onPress={() => setSure(false)}>
                Keep my account
              </Button>
            </>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => setSure(true)}
              className="mt-stack min-h-[50px] items-center justify-center rounded-control bg-destructive/15 px-4 active:opacity-80"
            >
              <Text className="text-[17px] font-semibold text-destructive">Delete my account</Text>
            </Pressable>
          )}
        </>
      )}
    </ScrollView>
  );
}
