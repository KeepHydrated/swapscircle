import { router } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
} from "react-native";

import { LogInNotice } from "@/components/app/Notice";
import { ItemForm } from "@/components/listings/ItemForm";
import { useToast } from "@/components/ui/Toast";
import { createMyItem, listMyDrafts, saveMyDraft } from "@/lib/api.gen";
import { useSession } from "@/lib/supabase-auth";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

// Where a person puts up an item they want to trade.
export default function PostScreen() {
  const c = useThemeColors();
  const padding = useTabScreenPadding();
  const { session, loading } = useSession();
  // One question at a time. A posted item leaves an empty form behind for the next one.
  const [round, setRound] = useState(0);
  const toast = useToast();
  const { state: drafts, reload: reloadDrafts } = useLoaded(
    listMyDrafts,
    Boolean(session),
  );
  const saved = drafts.status === "ready" ? drafts.data.drafts.length : 0;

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
                void reloadDrafts();
              }}
            />
            {saved > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Drafts, ${saved} saved`}
                onPress={() => router.push("/drafts")}
                className="min-h-[44px] items-center justify-center active:opacity-60"
              >
                <Text className="text-[15px] leading-5 text-muted-foreground">
                  Drafts ({saved})
                </Text>
              </Pressable>
            ) : null}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
