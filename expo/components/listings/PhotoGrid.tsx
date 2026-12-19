import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useLayoutEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { tick } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { radius, space, useThemeColors } from "@/lib/theme";

export type GridPhoto = { uri: string };

const TILE = 96;
const GAP = space.stack;
const STEP = TILE + GAP;
const HOLD_MS = 250;

// What the held photo is doing, shared by every tile so the others can make room for it.
type Drag = {
  from: SharedValue<number>;
  dx: SharedValue<number>;
  dy: SharedValue<number>;
  columns: SharedValue<number>;
  count: SharedValue<number>;
};

/** The place a photo held at `from` and dragged by (dx, dy) would land in. */
function landing(from: number, dx: number, dy: number, columns: number, count: number) {
  "worklet";
  const column = Math.min(columns - 1, Math.max(0, (from % columns) + Math.round(dx / STEP)));
  const row = Math.max(0, Math.floor(from / columns) + Math.round(dy / STEP));
  return Math.min(count - 1, Math.max(0, row * columns + column));
}

function Tile({
  photo,
  index,
  drag,
  onMove,
  onRemove,
}: {
  photo: GridPhoto;
  index: number;
  drag: Drag;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
}) {
  const c = useThemeColors();

  const pan = usePanGesture({
    activateAfterLongPress: HOLD_MS,
    onActivate: () => {
      drag.dx.value = 0;
      drag.dy.value = 0;
      drag.from.value = index;
      scheduleOnRN(tick);
    },
    onUpdate: (e) => {
      drag.dx.value = e.translationX;
      drag.dy.value = e.translationY;
    },
    onDeactivate: () => {
      const from = drag.from.value;
      if (from < 0) return;
      const to = landing(from, drag.dx.value, drag.dy.value, drag.columns.value, drag.count.value);
      // A photo that moved stays lifted until the new order is drawn, so nothing flashes back.
      if (to === from) drag.from.value = -1;
      else scheduleOnRN(onMove, from, to);
    },
  });

  const style = useAnimatedStyle(() => {
    const from = drag.from.value;
    if (from < 0) return { zIndex: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };
    if (from === index) {
      return { zIndex: 10, transform: [{ translateX: drag.dx.value }, { translateY: drag.dy.value }, { scale: 1.06 }] };
    }
    const columns = drag.columns.value;
    const to = landing(from, drag.dx.value, drag.dy.value, columns, drag.count.value);
    // Photos between the old place and the new one each step one place towards the gap.
    const place = from < index && index <= to ? index - 1 : to <= index && index < from ? index + 1 : index;
    const x = ((place % columns) - (index % columns)) * STEP;
    const y = (Math.floor(place / columns) - Math.floor(index / columns)) * STEP;
    return {
      zIndex: 0,
      transform: [{ translateX: withTiming(x, { duration: 180 }) }, { translateY: withTiming(y, { duration: 180 }) }, { scale: 1 }],
    };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View testID={`photo-${index + 1}`} style={[{ width: TILE, height: TILE }, style]}>
        {/* The picture takes no touches itself, so the browser never starts dragging the image instead. */}
        <View pointerEvents="none">
          <Image
            source={{ uri: photo.uri }}
            contentFit="cover"
            accessibilityLabel={`Photo ${index + 1}`}
            style={{ width: TILE, height: TILE, borderRadius: radius.control, backgroundColor: c.muted }}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove photo ${index + 1}`}
          onPress={onRemove}
          className="absolute right-0 top-0 h-[44px] w-[44px] items-end p-[4px] active:opacity-70"
        >
          <View className="h-[24px] w-[24px] items-center justify-center rounded-full bg-card">
            <SymbolView {...symbolProps("xmark")} size={14} tintColor={c.foreground} />
          </View>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

/** The listing's photos in rows. Holding a photo lifts it so it can be dragged to another place; the first one is the cover. */
export function PhotoGrid<T extends GridPhoto>({
  photos,
  max,
  onChange,
  onAdd,
}: {
  photos: T[];
  max: number;
  onChange: (photos: T[]) => void;
  onAdd: () => void;
}) {
  const c = useThemeColors();
  const [width, setWidth] = useState(0);
  const from = useSharedValue(-1);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const columns = useSharedValue(3);
  const count = useSharedValue(photos.length);
  const drag: Drag = { from, dx, dy, columns, count };

  useLayoutEffect(() => {
    // The new order is on screen, so the lifted photo is set down in its place.
    from.value = -1;
    count.value = photos.length;
  }, [photos, from, count]);

  useLayoutEffect(() => {
    if (width > 0) columns.value = Math.max(1, Math.floor((width + GAP) / STEP));
  }, [width, columns]);

  const move = (start: number, end: number) => {
    const next = [...photos];
    const [moved] = next.splice(start, 1);
    if (!moved) return;
    next.splice(end, 0, moved);
    onChange(next);
  };

  return (
    <View className="gap-stack">
      <View
        className="flex-row flex-wrap"
        style={{ gap: GAP }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {photos.map((photo, index) => (
          <Tile
            key={photo.uri}
            photo={photo}
            index={index}
            drag={drag}
            onMove={move}
            onRemove={() => onChange(photos.filter((other) => other !== photo))}
          />
        ))}
        {photos.length < max ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a photo"
            onPress={onAdd}
            className="items-center justify-center rounded-control bg-secondary active:opacity-80"
            style={{ width: TILE, height: TILE }}
          >
            <SymbolView {...symbolProps("camera")} size={24} tintColor={c.mutedForeground} />
            <Text className="pt-inline text-[13px] leading-[18px] text-muted-foreground">Add photos</Text>
          </Pressable>
        ) : null}
      </View>
      {photos.length > 1 ? (
        <Text className="text-[13px] leading-[18px] text-muted-foreground">Hold and drag a photo to move it. The first one is the cover.</Text>
      ) : null}
    </View>
  );
}
