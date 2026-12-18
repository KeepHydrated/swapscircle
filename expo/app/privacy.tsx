import { Stack } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { readable } from "@/lib/layout";
import { screenHeader } from "@/lib/screen-header";
import { space, useThemeColors } from "@/lib/theme";

// The same policy as the website's /privacy page, in the app so it can be read before logging in and offline.
const sections: { title: string; body: string[] }[] = [
  {
    title: "What we collect",
    body: [
      "When you log in and use SwapsCircle, we collect your email address and password; your profile (username, bio, ZIP code and profile photo); your listings with their photos and descriptions; your trades and the messages and photos you send in trade chats; and your likes, the items you hide, the people you block and the reports you send.",
      "The app opens your photo library only when you choose a photo to add. It does not use your camera, microphone, contacts or precise location, and it has no advertising or tracking tools.",
    ],
  },
  {
    title: "How we use it",
    body: [
      "We use this information to run SwapsCircle: to show your listings and profile to other members, arrange trades, deliver your messages, keep the community safe and answer support requests. We do not sell your information.",
    ],
  },
  {
    title: "What other people can see",
    body: [
      "Your username, profile photo, bio, listings and reviews are visible to other people. Your email address is not shown on your public profile. Messages are visible to you, the person you are trading with, and SwapsCircle admins when reviewing a report or a support request.",
    ],
  },
  {
    title: "Who receives your information",
    body: [
      "Supabase stores our database, files and sign-in accounts. Lovable hosts the service the app connects to. The SwapsCircle website uses a few more tools, described in the policy at swapscircle.com/privacy.",
    ],
  },
  {
    title: "On your phone",
    body: ["The app keeps your sign-in in your phone's secure storage so you stay logged in. Logging out removes it."],
  },
  {
    title: "Deleting your account",
    body: [
      "You can delete your account at any time in Settings, under Delete account. This removes your account and your SwapsCircle data. You can also edit your profile and listings whenever you like.",
    ],
  },
  {
    title: "Contact",
    body: ["Questions about this policy or your information: support@swapscircle.com."],
  },
];

export default function PrivacyScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ paddingHorizontal: space.margin, paddingTop: space.stack, paddingBottom: insets.bottom + space.group }}
    >
      <Stack.Screen options={screenHeader(c, "Privacy policy")} />
      <View style={readable}>
        <Text className="text-[13px] leading-[18px] text-muted-foreground">Last updated December 18, 2026</Text>
        {sections.map((section) => (
          <View key={section.title} className="gap-stack border-b border-border py-inset">
            <Text accessibilityRole="header" className="text-[20px] font-bold leading-[25px] text-foreground">
              {section.title}
            </Text>
            {section.body.map((paragraph) => (
              <Text key={paragraph} selectable className="text-[17px] leading-[24px] text-foreground">
                {paragraph}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
