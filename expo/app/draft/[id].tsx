import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogInNotice, Notice } from "@/components/app/Notice";
import { ItemForm } from "@/components/listings/ItemForm";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { createMyItem, listMyDrafts, updateMyDraft } from "@/lib/api.gen";
import { screenHeader } from "@/lib/screen-header";
import { useSession } from "@/lib/supabase-auth";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

// Finishing an item saved for later: the posting questions, filled in with what was saved.
export default function DraftScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, loading } = useSession();
  const load = useCallback(
    async () =>
      (await listMyDrafts()).drafts.find((draft) => draft.id === id) ?? null,
    [id],
  );
  const { state, reload } = useLoaded(load, Boolean(session));
  const leave = () =>
    router.canGoBack() ? router.back() : router.replace("/drafts");

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <Stack.Screen options={screenHeader(c)} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          padding: space.margin,
          paddingBottom: insets.bottom + space.group,
          gap: space.item,
          flexGrow: 1,
        }}
      >
        {loading ? null : !session ? (
          <LogInNotice
            title="Log in to finish your draft"
            body="Your drafts appear once you are logged in."
          />
        ) : state.status === "failed" ? (
          <Notice
            title="This draft didn't load"
            body="Check your connection and try again."
          >
            <Button onPress={() => void reload()}>Try again</Button>
          </Notice>
        ) : state.status === "unavailable" ? (
          <Notice
            title="Drafts aren't available here"
            body="They appear once the app is connected to SwapsCircle."
          />
        ) : state.status !== "ready" ? (
          <View className="gap-item">
            <View className="h-[96px] w-[96px] rounded-control bg-muted" />
            <View className="h-[44px] rounded-control bg-muted" />
            <View className="h-[96px] rounded-control bg-muted" />
          </View>
        ) : !state.data ? (
          <Notice title="This draft is gone" body="It was posted or deleted.">
            <Button onPress={leave}>Go back</Button>
          </Notice>
        ) : (
          // Keyed by the draft, so a reload on focus never overwrites what was typed.
          <ItemForm
            key={state.data.id}
            stepped
            initial={state.data}
            saveLabel="Post item"
            onSave={async (values) => {
              await createMyItem({ ...values, draftId: id });
              router.dismissAll();
              router.navigate("/profile");
            }}
            onSaveDraft={async (values) => {
              await updateMyDraft({ id, ...values });
              toast.show({ message: "Draft saved", symbol: "checkmark" });
              leave();
            }}
          />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
