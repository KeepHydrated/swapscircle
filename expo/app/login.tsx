import { router, Stack } from "expo-router";
import { useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, type TextInputInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Input } from "@/components/ui/Input";
import { signIn } from "@/lib/supabase-auth";
import { space, useThemeColors } from "@/lib/theme";

export default function LoginScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const passwordField = useRef<TextInputInstance>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const ready = email.trim().length > 0 && password.length > 0 && !busy;

  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    setProblem(null);
    try {
      await signIn(email.trim(), password);
      if (router.canGoBack()) router.back();
      else router.replace("/");
    } catch {
      setProblem("That email and password don't match an account. Check them and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: "Log in",
          headerShadowVisible: false,
          headerBackButtonDisplayMode: "minimal",
          headerStyle: Platform.OS === "web" ? { backgroundColor: c.background } : undefined,
          contentStyle: { backgroundColor: c.background },
        }}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.group, gap: space.item }}
      >
        <Text className="pb-stack text-[15px] leading-5 text-muted-foreground">
          Use the email and password of your SwapsCircle account.
        </Text>
        <Input
          value={email}
          onChangeText={setEmail}
          placeholder="Email"
          accessibilityLabel="Email"
          keyboardType="email-address"
          textContentType="username"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          onSubmitEditing={() => passwordField.current?.focus()}
        />
        <Input
          ref={passwordField}
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          accessibilityLabel="Password"
          secureTextEntry
          textContentType="password"
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        {problem ? (
          <Text accessibilityLiveRegion="polite" className="text-[15px] leading-5 text-destructive">
            {problem}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready, busy }}
          disabled={!ready}
          onPress={() => void submit()}
          className={`mt-stack min-h-[50px] flex-row items-center justify-center rounded-control bg-primary px-4 active:opacity-90 ${ready || busy ? "" : "opacity-50"}`}
        >
          {busy ? (
            <ActivityIndicator color={c.primaryForeground} />
          ) : (
            <Text className="text-[17px] font-semibold text-primary-foreground">Log in</Text>
          )}
        </Pressable>
        <View className="pt-item">
          <Text className="text-center text-[13px] leading-[18px] text-muted-foreground">
            New to SwapsCircle? Create your account at swapscircle.com.
          </Text>
          {/* Shown before any account detail is entered, where both stores look for it. */}
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push("/privacy")}
            className="min-h-[44px] items-center justify-center active:opacity-60"
          >
            <Text className="text-[15px] leading-5 text-primary">Privacy policy</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
