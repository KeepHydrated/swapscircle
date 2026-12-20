import { router, Stack } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ItemForm } from "@/components/listings/ItemForm";
import { useToast } from "@/components/ui/Toast";
import { createMyItem, saveMyDraft } from "@/lib/api.gen";
import { screenHeader } from "@/lib/screen-header";
import { useSession } from "@/lib/supabase-auth";
import { space, useThemeColors } from "@/lib/theme";

// Where a person puts up an item they want to trade, opened from Add item on their profile.
export default function PostScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  // One question at a time. A posted item leaves an empty form behind for the next one.
  const [round, setRound] = useState(0);
  const toast = useToast();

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
          paddingHorizontal: space.margin,
          paddingBottom: insets.bottom + space.group,
          gap: space.item,
          flexGrow: 1,
        }}
      >
        {loading ? null : (
          // Anyone can fill this in; posting asks a visitor to log in, and their answers wait here for them.
          <ItemForm
            key={round}
            stepped
            saveLabel={session ? "Post item" : "Log in to post"}
            beforeSave={() => {
              if (session) return true;
              router.push("/login");
              return false;
            }}
            onSave={async (values) => {
              await createMyItem(values);
              setRound((current) => current + 1);
              router.navigate("/profile");
            }}
            onDiscard={() => setRound((current) => current + 1)}
            {...(session
              ? {
                  onSaveDraft: async (values) => {
                    await saveMyDraft(values);
                    setRound((current) => current + 1);
                    toast.show({ message: "Draft saved", symbol: "checkmark" });
                  },
                }
              : {})}
          />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
