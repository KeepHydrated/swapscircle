import { SymbolView } from "expo-symbols";
import { Pressable, Text } from "react-native";

import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

// A pill for a choice: filled while chosen, with a count and an arrow when it opens a set of choices.
export function Chip({
  label,
  selected,
  onPress,
  icon,
  count,
  expanded,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: "person.2";
  count?: number;
  expanded?: boolean;
}) {
  const c = useThemeColors();
  const on = selected ?? (count ?? 0) > 0;
  const tint = on ? c.primaryForeground : c.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count} chosen` : label}
      accessibilityState={expanded === undefined ? { selected: on } : { selected: on, expanded }}
      onPress={onPress}
      className={cn(
        "min-h-[44px] min-w-[44px] flex-row items-center justify-center gap-inline rounded-full px-4 active:opacity-80",
        on ? "bg-primary" : "bg-secondary",
      )}
    >
      {icon ? <SymbolView {...symbolProps(icon)} size={18} tintColor={tint} /> : null}
      <Text className={cn("text-[15px]", on ? "font-semibold text-primary-foreground" : "text-foreground")}>
        {count ? `${label} (${count})` : label}
      </Text>
      {expanded === undefined ? null : (
        <SymbolView {...symbolProps(expanded ? "chevron.up" : "chevron.down")} size={18} tintColor={tint} />
      )}
    </Pressable>
  );
}
