import { router, Stack } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { materialSymbol, symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

import { AnchoredMenu } from "./AnchoredMenu";
import type { HeaderAction, HeaderActionsProps } from "./types";

// Stack.Toolbar draws nothing on Android for an SF Symbol, so the actions go in `headerRight` as top app bar buttons.
export function HeaderActions({ actions, tint, overPhoto = false }: HeaderActionsProps) {
  const c = useThemeColors();
  const color = tint ?? c.foreground;
  return (
    <Stack.Screen
      options={{
        ...(overPhoto
          ? {
              headerLeft: () => (
                <ActionButton
                  action={{ icon: "chevron.left", android: "arrow_back", label: "Back", onPress: () => (router.canGoBack() ? router.back() : router.replace("/")) }}
                  color={color}
                  ripple={c.muted}
                  surface={c.card}
                />
              ),
            }
          : {}),
        headerRight: () => (
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            {actions.map((action) => (
              <ActionButton key={action.label} action={action} color={color} ripple={c.muted} {...(overPhoto ? { surface: c.card } : {})} />
            ))}
          </View>
        ),
      }}
    />
  );
}

function ActionButton({ action, color, ripple, surface }: { action: HeaderAction; color: string; ripple: string; surface?: string }) {
  const [open, setOpen] = useState(false);
  const overflow = action.menu && /^ellipsis(\.circle)?$/.test(action.icon);
  const android = action.android ?? (overflow ? "more_vert" : materialSymbol(action.icon));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action.label}
      accessibilityState={action.menu ? { expanded: open } : undefined}
      onPress={action.menu ? () => setOpen(true) : action.onPress}
      android_ripple={{ color: ripple, borderless: true, radius: 24 }}
      style={{ minWidth: 48, height: 48, paddingHorizontal: android ? 0 : 12, alignItems: "center", justifyContent: "center" }}
      className="active:opacity-60"
    >
      {android && surface ? (
        // A filled circle keeps the icon readable over a light or a dark photo.
        <View
          style={{
            minWidth: 36,
            height: 36,
            borderRadius: 18,
            paddingHorizontal: action.count === undefined ? 0 : 10,
            gap: 4,
            flexDirection: "row",
            backgroundColor: surface,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* Keyed so the icon remounts: swapped in place, a filled glyph can stay blank on web. */}
          <SymbolView key={String(action.icon)} {...symbolProps(action.icon, { android })} size={20} tintColor={color} />
          {action.count === undefined ? null : (
            <Text testID="header-count" style={{ fontSize: 14, fontWeight: "600", color, fontVariant: ["tabular-nums"] }}>
              {action.count}
            </Text>
          )}
        </View>
      ) : android ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <SymbolView {...symbolProps(action.icon, { android })} size={24} tintColor={color} />
          {action.count === undefined ? null : (
            <Text testID="header-count" style={{ fontSize: 14, fontWeight: "600", color, fontVariant: ["tabular-nums"] }}>
              {action.count}
            </Text>
          )}
        </View>
      ) : (
        <Text style={{ fontSize: 14, fontWeight: "500", color }}>{action.label}</Text>
      )}
      {action.menu ? <AnchoredMenu open={open} onClose={() => setOpen(false)} items={action.menu} /> : null}
    </Pressable>
  );
}
