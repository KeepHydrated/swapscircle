import type { Ref } from "react";
import { Platform, TextInput, type TextInputInstance, type TextInputProps, type TextStyle } from "react-native";

import { cn } from "@/lib/utils";

interface InputProps extends TextInputProps {
  className?: string;
  ref?: Ref<TextInputInstance>;
}

// Browsers draw their own blue ring around a focused box; phones draw none, so the web preview drops it to match.
// It has to be the style that goes: a browser still draws its ring at zero width. React Native's types don't know "none".
const noRing = Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as TextStyle) : undefined;

export function Input({ className, ref, style, ...props }: InputProps) {
  return (
    <TextInput
      ref={ref}
      className={cn(
        "min-h-[44px] rounded-control bg-input px-4 py-3 text-base text-foreground placeholder:text-muted-foreground",
        className,
      )}
      {...props}
      style={[noRing, style]}
    />
  );
}
