import { router, Stack, type Href } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogInNotice } from "@/components/app/Notice";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Button } from "@/components/ui/Button";
import { setAppearance, useAppearance, type Appearance } from "@/lib/appearance";
import { forgetLikes } from "@/lib/liked-store";
import { screenHeader } from "@/lib/screen-header";
import { signOut, useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";

const pages: { label: string; href: Href }[] = [
  { label: "Trade history", href: "/trade-history" },
  { label: "Hidden items", href: "/hidden-items" },
  { label: "Blocked people", href: "/blocked-people" },
];

export default function SettingsScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  const appearance = useAppearance();

  const logOut = () => {
    forgetLikes();
    void signOut();
    router.replace("/profile");
  };

  const row = "min-h-[52px] flex-row items-center border-b border-border active:opacity-60";

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ paddingHorizontal: space.margin, paddingBottom: insets.bottom + space.group, flexGrow: 1 }}
    >
      <Stack.Screen options={screenHeader(c, "Settings")} />
      {loading ? null : !session ? (
        <LogInNotice title="Log in to see your settings" body="Your settings appear once you are logged in.">
          <Button variant="ghost" onPress={() => router.push("/privacy")}>
            Privacy policy
          </Button>
        </LogInNotice>
      ) : (
        <View>
          {pages.map((page) => (
            <Pressable key={page.label} accessibilityRole="button" onPress={() => router.push(page.href)} className={row}>
              <Text className="flex-1 text-[17px] leading-[22px] text-foreground">{page.label}</Text>
              <SymbolView {...symbolProps("chevron.right")} size={20} tintColor={c.mutedForeground} />
            </Pressable>
          ))}
          <View testID="appearance" className="gap-stack border-b border-border py-[14px]">
            <Text className="text-[17px] leading-[22px] text-foreground">Appearance</Text>
            <SegmentedControl<Appearance>
              options={[
                { label: "Phone setting", value: "system" },
                { label: "Light", value: "light" },
                { label: "Dark", value: "dark" },
              ]}
              value={appearance}
              onChange={setAppearance}
            />
          </View>
          <Pressable accessibilityRole="button" onPress={() => router.push("/privacy")} className={row}>
            <Text className="flex-1 text-[17px] leading-[22px] text-foreground">Privacy policy</Text>
            <SymbolView {...symbolProps("chevron.right")} size={20} tintColor={c.mutedForeground} />
          </Pressable>
          <Pressable accessibilityRole="button" onPress={logOut} className={row}>
            <Text className="flex-1 text-[17px] leading-[22px] text-foreground">Log out</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push("/delete-account")} className={row}>
            <Text className="flex-1 text-[17px] leading-[22px] text-destructive">Delete account</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}
