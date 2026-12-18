import { Stack } from "expo-router";

import type { HeaderActionsProps } from "./types";

/** The screen's header buttons, in the native toolbar on the trailing edge. */
export function HeaderActions({ actions, tint }: HeaderActionsProps) {
  return (
    <Stack.Toolbar placement="right">
      {actions.map((action) =>
        action.menu ? (
          <Stack.Toolbar.Menu key={action.label} icon={action.icon} accessibilityLabel={action.label} tintColor={tint}>
            {action.menu.map((item) => (
              <Stack.Toolbar.MenuAction
                key={item.label}
                icon={item.icon}
                destructive={item.destructive}
                onPress={item.onPress}
              >
                {item.label}
              </Stack.Toolbar.MenuAction>
            ))}
          </Stack.Toolbar.Menu>
        ) : action.count !== undefined ? (
          // The number rides on the icon as the toolbar's own badge.
          <Stack.Toolbar.Button key={action.label} accessibilityLabel={action.label} tintColor={tint} onPress={action.onPress}>
            <Stack.Toolbar.Icon sf={action.icon} />
            <Stack.Toolbar.Badge>{String(action.count)}</Stack.Toolbar.Badge>
          </Stack.Toolbar.Button>
        ) : (
          <Stack.Toolbar.Button
            key={action.label}
            icon={action.icon}
            accessibilityLabel={action.label}
            tintColor={tint}
            onPress={action.onPress}
          />
        ),
      )}
    </Stack.Toolbar>
  );
}
