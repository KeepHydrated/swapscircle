import { router } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";

import { LogInNotice } from "@/components/app/Notice";
import { ItemForm } from "@/components/listings/ItemForm";
import { useToast } from "@/components/ui/Toast";
import { createMyItem, saveMyDraft } from "@/lib/api.gen";
import { useSession } from "@/lib/supabase-auth";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { space, useThemeColors } from "@/lib/theme";

// Where a person puts up an item they want to trade.
export default function PostScreen() {
  const c = useThemeColors();
  const padding = useTabScreenPadding();
  const { session, loading } = useSession();
  // One question at a time. A posted item leaves an empty form behind for the next one.
  const [round, setRound] = useState(0);
  const toast = useToast();

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingHorizontal: space.margin,
          paddingTop: padding.top,
          paddingBottom: padding.bottom,
          gap: space.item,
          flexGrow: 1,
        }}
      >
        {loading ? null : !session ? (
          <LogInNotice
            title="Put an item up for trade"
            body="Log in to post something you'd like to swap."
          />
        ) : (
          <>
            <ItemForm
              key={round}
              stepped
              saveLabel="Post item"
              onSave={async (values) => {
                await createMyItem(values);
                setRound((current) => current + 1);
                router.navigate("/profile");
              }}
              onDiscard={() => setRound((current) => current + 1)}
            onSaveDraft={async (values) => {
                await saveMyDraft(values);
                setRound((current) => current + 1);
                toast.show({ message: "Draft saved", symbol: "checkmark" });
              }}
            />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
