import { NativeTabs } from "expo-router/native-tabs";

import { usePlatformTabsOptions } from "@/components/native";
import { useSession } from "@/lib/supabase-auth";
import { tabs } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";
import { unreadBadge, useUnreadNotifications } from "@/lib/unread-notifications";

export default function TabsLayout() {
  const platform = usePlatformTabsOptions();
  const c = useThemeColors();
  const { session } = useSession();
  // The bell carries the number of notifications not seen yet.
  const badge = unreadBadge(useUnreadNotifications(Boolean(session)));
  return (
    <NativeTabs {...platform} tintColor={c.primary} indicatorColor={c.secondary} labelVisibilityMode="unlabeled">
      {tabs.map((tab) => (
        // The pages jump to the top themselves on a second tap, so the system's animated scroll stays off.
        <NativeTabs.Trigger key={tab.name} name={tab.name} disableScrollToTop>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label hidden>{tab.title}</NativeTabs.Trigger.Label>
          {tab.name === "notifications" && badge ? <NativeTabs.Trigger.Badge>{badge}</NativeTabs.Trigger.Badge> : null}
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
