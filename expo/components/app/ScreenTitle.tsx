import { Text } from "react-native";

// The large title at the top of each main screen.
export function ScreenTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="pb-item text-[34px] font-bold leading-[41px] text-foreground">
      {children}
    </Text>
  );
}
