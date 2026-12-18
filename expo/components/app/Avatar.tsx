import { Image } from "expo-image";
import { Text, View } from "react-native";

// A person: their photo, or their initial when they have none.
export function Avatar({ name, url, size }: { name: string; url: string | null; size: number }) {
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (url) return <Image source={{ uri: url }} contentFit="cover" transition={200} style={shape} accessibilityLabel={name} />;
  return (
    <View className="items-center justify-center bg-primary" style={shape}>
      <Text className="font-semibold text-primary-foreground" style={{ fontSize: size * 0.4 }}>
        {name.trim().charAt(0).toUpperCase() || "S"}
      </Text>
    </View>
  );
}
