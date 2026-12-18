import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogInNotice, Notice } from "@/components/app/Notice";
import { ItemForm } from "@/components/listings/ItemForm";
import { Button } from "@/components/ui/Button";
import { getMyItem, updateMyItem } from "@/lib/api.gen";
import { screenHeader } from "@/lib/screen-header";
import { useSession } from "@/lib/supabase-auth";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

// Changing one of the person's own listings; the same form as posting, filled in.
export default function EditItemScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, loading } = useSession();
  const load = useCallback(() => getMyItem({ id }), [id]);
  const { state, reload } = useLoaded(load, Boolean(session));

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Stack.Screen options={screenHeader(c, "Back to your items")} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.group, gap: space.item, flexGrow: 1 }}
      >
        {loading ? null : !session ? (
          <LogInNotice title="Log in to edit your item" body="Your listings appear once you are logged in." />
        ) : state.status === "failed" ? (
          <Notice title="This item didn't load" body="It may have been removed, or your connection dropped.">
            <Button onPress={() => void reload()}>Try again</Button>
          </Notice>
        ) : state.status === "unavailable" ? (
          <Notice title="Editing isn't available here" body="It works once the app is connected to SwapsCircle." />
        ) : state.status !== "ready" ? (
          <View className="gap-item">
            <View className="h-[96px] w-[96px] rounded-control bg-muted" />
            <View className="h-[44px] rounded-control bg-muted" />
            <View className="h-[96px] rounded-control bg-muted" />
          </View>
        ) : (
          // Keyed by the listing, so a reload on focus never overwrites what was typed.
          <ItemForm
            key={state.data.id}
            initial={state.data}
            saveLabel="Save changes"
            onSave={async (values) => {
              await updateMyItem({ id, ...values });
              if (router.canGoBack()) router.back();
              else router.replace("/edit-items");
            }}
          />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
