import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";

import { closeLeaveQuestion, useLeaveQuestion } from "@/lib/leave-prompt";
import { useThemeColors } from "@/lib/theme";

/** Mounted once in the root layout: asks whether to keep a half-filled item as a draft before the person leaves it. */
export function LeavePrompt() {
  const c = useThemeColors();
  const question = useLeaveQuestion();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    setBusy(false);
    setProblem(null);
  }, [question]);

  const save = async () => {
    if (!question || busy) return;
    setBusy(true);
    setProblem(null);
    const failed = await question.save();
    setBusy(false);
    if (failed) setProblem(failed);
    else {
      closeLeaveQuestion();
      question.leave();
    }
  };
  const leave = () => {
    if (!question || busy) return;
    closeLeaveQuestion();
    question.leave();
    question.discard();
  };

  return (
    // The system back button leaves what was filled in where it is.
    <Modal visible={question !== null} transparent animationType="fade" onRequestClose={() => (busy ? undefined : closeLeaveQuestion())} statusBarTranslucent>
      <View className="flex-1 items-center justify-center bg-black/50 px-margin">
        <Pressable testID="popup-backdrop" accessibilityLabel="Close" onPress={() => (busy ? undefined : closeLeaveQuestion())} className="absolute inset-0" />
        <View testID="leave-prompt" accessibilityViewIsModal className="w-full max-w-[340px] gap-stack rounded-[20px] bg-card p-margin">
          <Text accessibilityRole="header" className="text-[20px] font-bold leading-[25px] text-foreground">
            Save this item as a draft?
          </Text>
          <Text className="pb-stack text-[15px] leading-5 text-muted-foreground">You can finish it later from Drafts.</Text>
          {problem ? (
            <Text accessibilityLiveRegion="polite" className="pb-stack text-[15px] leading-5 text-destructive">
              {problem}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save draft"
            accessibilityState={{ disabled: busy, busy }}
            disabled={busy}
            onPress={() => void save()}
            className="min-h-[50px] items-center justify-center rounded-control bg-primary px-4 active:opacity-90"
          >
            {busy ? <ActivityIndicator color={c.primaryForeground} /> : <Text className="text-[17px] font-semibold text-primary-foreground">Save draft</Text>}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Leave without saving"
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={leave}
            className="min-h-[44px] items-center justify-center rounded-control px-4 active:opacity-60"
          >
            <Text className="text-[16px] font-semibold leading-[21px] text-destructive">Leave without saving</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Keep editing"
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={closeLeaveQuestion}
            className="min-h-[44px] items-center justify-center rounded-control px-4 active:opacity-60"
          >
            <Text className="text-[16px] font-semibold leading-[21px] text-foreground">Keep editing</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
