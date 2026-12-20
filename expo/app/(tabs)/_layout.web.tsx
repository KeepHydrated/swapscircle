import { Tabs } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";

import { FloatingTabBar } from "@/components/floating-tab-bar";
import { useSession } from "@/lib/supabase-auth";
import { tabs } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";
import { unreadBadge, useUnreadNotifications } from "@/lib/unread-notifications";

export default function TabsLayout() {
  const c = useThemeColors();
  const { session } = useSession();
  // The bell carries the number of notifications not seen yet.
  const badge = unreadBadge(useUnreadNotifications(Boolean(session)));
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarShowLabel: false, tabBarActiveTintColor: c.primary }} tabBar={(props) => <FloatingTabBar {...props} />}>
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            ...(tab.name === "notifications" && badge
              ? { tabBarBadge: badge, tabBarAccessibilityLabel: `${tab.title}, ${badge} new` }
              : {}),
            tabBarIcon: ({ color, size }) => <SymbolView name={{ web: tab.web }} tintColor={color} size={size} />,
          }}
        />
      ))}
    </Tabs>
  );
}
