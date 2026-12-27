import { useState, type Ref } from "react";
import { Platform, TextInput, type TextInputInstance, type TextInputProps, type TextStyle } from "react-native";

import { cn } from "@/lib/utils";

interface InputProps extends TextInputProps {
  className?: string;
  ref?: Ref<TextInputInstance>;
}

// Browsers draw their own blue ring around a focused box; phones draw none, so the web preview drops it to match.
// It has to be the style that goes: a browser still draws its ring at zero width. React Native's types don't know "none".
const noRing = Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as TextStyle) : undefined;

// A phone's multi-line box starts one line tall and grows as you type; a browser's starts two lines tall and never grows.
// In the web preview it starts at one line and follows the text instead, up to the caller's max height.
const isWeb = Platform.OS === "web";

export function Input({ className, ref, style, onContentSizeChange, ...props }: InputProps) {
  const [grown, setGrown] = useState<number | null>(null);
  const growsOnWeb = isWeb && props.multiline === true;
  const webHeight = growsOnWeb && grown !== null && props.value ? { height: grown } : undefined;
  return (
    <TextInput
      ref={ref}
      className={cn(
        "min-h-[44px] rounded-control bg-input px-4 py-3 text-base text-foreground placeholder:text-muted-foreground",
        className,
      )}
      {...props}
      {...(growsOnWeb ? { rows: 1 } : {})}
      onContentSizeChange={(event) => {
        if (growsOnWeb) setGrown(event.nativeEvent.contentSize.height);
        onContentSizeChange?.(event);
      }}
      style={[noRing, style, webHeight]}
    />
  );
}
