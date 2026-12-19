import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

// Both packages need native code that an older installed build may lack, so neither is imported at the top.
const has = (name: string) => Platform.OS === "web" || requireOptionalNativeModule(name) != null;
const picker = has("ExponentImagePicker") ? (require("expo-image-picker") as typeof import("expo-image-picker")) : null;
const manipulator = has("ExpoImageManipulator")
  ? (require("expo-image-manipulator") as typeof import("expo-image-manipulator"))
  : null;

/** False on a build made before photos were added; the chat then says an update is needed. */
export const photoPickerAvailable = picker != null && manipulator != null;

export type PickedPhoto = { uri: string; base64: string };

// The API accepts 1 MB per request, so a photo is shrunk until its base64 fits with room for the text.
const MAX_BASE64 = 900_000;
const STEPS = [
  { side: 1280, compress: 0.7 },
  { side: 960, compress: 0.6 },
  { side: 720, compress: 0.5 },
];

// A profile photo is shown small, so it is cropped square and kept small.
const SQUARE_STEPS = [{ side: 512, compress: 0.8 }];

/**
 * Opens the photo library. Resolves to null when the person cancels; throws when the photo cannot be prepared.
 * `square` lets the person crop it to a square, for a profile photo.
 */
export async function pickPhoto(options: { square?: boolean } = {}): Promise<PickedPhoto | null> {
  if (!picker || !manipulator) throw new Error("Photo picker unavailable");
  const result = await picker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 1,
    ...(options.square ? { allowsEditing: true, aspect: [1, 1] as [number, number] } : {}),
  });
  const asset = result.canceled ? undefined : result.assets[0];
  return asset ? prepare(asset, options.square ? SQUARE_STEPS : STEPS) : null;
}

/**
 * Opens the photo library for up to `limit` photos at once. Resolves to an empty list when the person cancels;
 * throws when a photo cannot be prepared.
 */
export async function pickPhotos(limit: number): Promise<PickedPhoto[]> {
  if (!picker || !manipulator) throw new Error("Photo picker unavailable");
  if (limit < 1) return [];
  const result = await picker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 1,
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    orderedSelection: true,
  });
  if (result.canceled) return [];
  const photos: PickedPhoto[] = [];
  // The web picker has no limit of its own, so extra photos are dropped here.
  for (const asset of result.assets.slice(0, limit)) photos.push(await prepare(asset, STEPS));
  return photos;
}

type Asset = { uri: string; width: number; height: number };

async function prepare(asset: Asset, steps: typeof STEPS): Promise<PickedPhoto> {
  if (!manipulator) throw new Error("Photo picker unavailable");
  for (const step of steps) {
    const landscape = asset.width >= asset.height;
    const longest = Math.max(asset.width, asset.height);
    const resize = longest > step.side ? [{ resize: landscape ? { width: step.side } : { height: step.side } }] : [];
    const out = await manipulator.manipulateAsync(asset.uri, resize, {
      compress: step.compress,
      format: manipulator.SaveFormat.JPEG,
      base64: true,
    });
    if (out.base64 && out.base64.length <= MAX_BASE64) return { uri: out.uri, base64: out.base64 };
  }
  throw new Error("Photo too large");
}
