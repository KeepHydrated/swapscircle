import { router, Stack, type Href } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogInNotice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { setAppearance } from "@/lib/appearance";
import { forgetLikes } from "@/lib/liked-store";
import { screenHeader } from "@/lib/screen-header";
import { signOut, useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useAppColorScheme, useThemeColors } from "@/lib/theme";

const pages: { label: string; href: Href }[] = [
  { label: "Trade history", href: "/trade-history" },
  { label: "Drafts", href: "/drafts" },
  { label: "Hidden items", href: "/hidden-items" },
  { label: "Blocked people", href: "/blocked-people" },
];

export default function SettingsScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  const dark = useAppColorScheme() === "dark";

  const logOut = () => {
    forgetLikes();
    void signOut();
    router.replace("/profile");
  };

  const row =
    "min-h-[52px] flex-row items-center border-b border-border active:opacity-60";

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{
        paddingHorizontal: space.margin,
        paddingBottom: insets.bottom + space.group,
        flexGrow: 1,
      }}
    >
      <Stack.Screen options={screenHeader(c)} />
      {loading ? null : !session ? (
        <LogInNotice
          title="Log in to see your settings"
          body="Your settings appear once you are logged in."
        >
          <Button variant="ghost" onPress={() => router.push("/privacy")}>
            Privacy policy
          </Button>
        </LogInNotice>
      ) : (
        <>
          <View>
            {pages.map((page) => (
              <Pressable
                key={page.label}
                accessibilityRole="button"
                onPress={() => router.push(page.href)}
                className={row}
              >
                <Text className="flex-1 text-[17px] leading-[22px] text-foreground">
                  {page.label}
                </Text>
                <SymbolView
                  {...symbolProps("chevron.right")}
                  size={20}
                  tintColor={c.mutedForeground}
                />
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/support")}
              className={row}
            >
              <Text className="flex-1 text-[17px] leading-[22px] text-foreground">
                Contact customer service
              </Text>
              <SymbolView
                {...symbolProps("chevron.right")}
                size={20}
                tintColor={c.mutedForeground}
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/privacy")}
              className={row}
            >
              <Text className="flex-1 text-[17px] leading-[22px] text-foreground">
                Privacy policy
              </Text>
              <SymbolView
                {...symbolProps("chevron.right")}
                size={20}
                tintColor={c.mutedForeground}
              />
            </Pressable>
            <View
              testID="appearance"
              className="min-h-[52px] flex-row items-center border-b border-border"
            >
              <Text className="flex-1 text-[17px] leading-[22px] text-foreground">
                Dark mode
              </Text>
              <Switch
                accessibilityLabel="Dark mode"
                value={dark}
                onValueChange={(on) => setAppearance(on ? "dark" : "light")}
                trackColor={{ false: c.border, true: c.primary }}
                thumbColor={c.card}
              />
            </View>
          </View>
          <View
            testID="account-actions"
            className="mt-pause border-t border-border"
          >
            <Pressable
              accessibilityRole="button"
              onPress={logOut}
              className={row}
            >
              <Text className="flex-1 text-[17px] leading-[22px] text-foreground">
                Log out
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/delete-account")}
              className={row}
            >
              <Text className="flex-1 text-[17px] leading-[22px] text-destructive">
                Delete account
              </Text>
            </Pressable>
          </View>
        </>
      )}
    </ScrollView>
  );
}
