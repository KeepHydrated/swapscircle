import { router } from "expo-router";
import type { ReactNode } from "react";
import { Text, View } from "react-native";

import { Button } from "@/components/ui/Button";

// A short message that stands in for a list: nothing yet, a failure, or a place that needs an account.
export function Notice({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <View className="flex-1 items-center justify-center gap-stack px-margin py-pause">
      <Text accessibilityRole="header" className="text-center text-[22px] font-bold leading-7 text-foreground">
        {title}
      </Text>
      <Text className="text-center text-[15px] leading-5 text-muted-foreground">{body}</Text>
      {children ? <View className="mt-item">{children}</View> : null}
    </View>
  );
}

export function LogInNotice({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <Notice title={title} body={body}>
      <Button onPress={() => router.push("/login")}>Log in</Button>
      {children}
    </Notice>
  );
}
