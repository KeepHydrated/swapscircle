import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { Chip } from "@/components/app/Chip";
import { Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { getItemFormOptions, uploadItemPhoto, type CreateMyItemInput, type GetMyItemOutput } from "@/lib/api.gen";
import { tick } from "@/lib/haptics";
import { pickPhoto, photoPickerAvailable } from "@/lib/photo-picker";
import { symbolProps } from "@/lib/symbols";
import { radius, space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";
import { cn } from "@/lib/utils";

export type ItemFormValues = CreateMyItemInput;
type Condition = ItemFormValues["condition"];
type Price = ItemFormValues["priceRange"];
// A photo already on the listing has its address; a newly picked one gets it when it is uploaded on save.
type Photo = { uri: string; url?: string; base64?: string };

// The same choices as the website's posting form.
const CONDITIONS: Condition[] = ["New", "Like New", "Good", "Fair", "Poor"];
const PRICES: Price[] = ["$0-50", "$50-100", "$100-250", "$250-500", "$500+"];
const TILE = 96;

const toggled = <T,>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((other) => other !== value) : [...list, value]);

/** The fields for posting or changing a listing. The screen around it scrolls and avoids the keyboard. */
export function ItemForm({
  initial,
  saveLabel,
  onSave,
}: {
  initial?: GetMyItemOutput;
  saveLabel: string;
  onSave: (values: ItemFormValues) => Promise<void>;
}) {
  const c = useThemeColors();
  const { state, reload } = useLoaded(getItemFormOptions, true);
  const [photos, setPhotos] = useState<Photo[]>(() => (initial?.photoUrls ?? []).map((url) => ({ uri: url, url })));
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [condition, setCondition] = useState<Condition | null>(CONDITIONS.find((value) => value === initial?.condition) ?? null);
  const [price, setPrice] = useState<Price | null>(PRICES.find((value) => value === initial?.priceRange) ?? null);
  const [wantsCategories, setWantsCategories] = useState<string[]>(initial?.wantsCategories ?? []);
  const [wantsConditions, setWantsConditions] = useState<Condition[]>(() =>
    CONDITIONS.filter((value) => initial?.wantsConditions.includes(value)),
  );
  const [wantsPrices, setWantsPrices] = useState<Price[]>(() => PRICES.filter((value) => initial?.wantsPriceRanges.includes(value)));
  const [wantsDescription, setWantsDescription] = useState(initial?.wantsDescription ?? "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // One set of choices is open at a time, so the form stays short.
  const [open, setOpen] = useState<string | null>(null);

  if (state.status === "failed") {
    return (
      <Notice title="The form didn't load" body="Check your connection and try again.">
        <Button onPress={() => void reload()}>Try again</Button>
      </Notice>
    );
  }
  if (state.status === "unavailable") {
    return <Notice title="Posting isn't available here" body="It works once the app is connected to SwapsCircle." />;
  }
  if (state.status !== "ready") {
    return (
      <View className="gap-item">
        <View className="rounded-control bg-muted" style={{ width: TILE, height: TILE }} />
        <View className="h-[44px] rounded-control bg-muted" />
        <View className="h-[96px] rounded-control bg-muted" />
        <View className="h-[44px] w-2/3 rounded-full bg-muted" />
      </View>
    );
  }

  const { maxPhotos } = state.data;
  // An older listing keeps a category the form no longer offers.
  const categories = initial?.category && !state.data.categories.includes(initial.category)
    ? [initial.category, ...state.data.categories]
    : state.data.categories;

  const addPhoto = async () => {
    if (!photoPickerAvailable) {
      setProblem("Update SwapsCircle to add photos.");
      return;
    }
    try {
      const picked = await pickPhoto();
      if (picked) setPhotos((list) => (list.length < maxPhotos ? [...list, { uri: picked.uri, base64: picked.base64 }] : list));
      setProblem(null);
    } catch {
      setProblem("That photo couldn't be added. Try another one.");
    }
  };

  const save = async () => {
    if (busy) return;
    const missing =
      photos.length === 0
        ? "Add at least one photo."
        : !name.trim()
          ? "Give your item a name."
          : !description.trim()
            ? "Describe your item."
            : !category
              ? "Choose a category."
              : !condition
                ? "Choose its condition."
                : !price
                  ? "Choose what it's worth."
                  : wantsCategories.length === 0
                    ? "Choose at least one category you'd trade it for."
                    : wantsConditions.length === 0
                      ? "Choose at least one condition you'd accept."
                      : wantsPrices.length === 0
                        ? "Choose at least one value you'd accept."
                        : null;
    if (missing || !condition || !price) {
      setProblem(missing);
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      // New photos go up one at a time; each keeps its address, so trying again never uploads it twice.
      const uploaded: Photo[] = [];
      for (const photo of photos) {
        uploaded.push(photo.url || !photo.base64 ? photo : { ...photo, url: (await uploadItemPhoto({ photo: photo.base64 })).url });
        setPhotos([...uploaded, ...photos.slice(uploaded.length)]);
      }
      await onSave({
        name: name.trim(),
        description: description.trim(),
        category,
        condition,
        priceRange: price,
        photoUrls: uploaded.flatMap((photo) => (photo.url ? [photo.url] : [])),
        wantsCategories,
        wantsConditions,
        wantsPriceRanges: wantsPrices,
        wantsDescription: wantsDescription.trim(),
      });
    } catch {
      setProblem("Your item wasn't saved. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const label = "pb-inline text-[13px] font-semibold leading-[18px] text-muted-foreground";
  const heading = "text-[20px] font-bold leading-[25px] text-foreground";
  // A field that shows what is chosen and opens its choices underneath when tapped.
  const select = <T extends string>(
    id: string,
    title: string,
    all: readonly T[],
    chosen: readonly T[],
    press: (value: T) => void,
    many: boolean,
  ) => {
    const expanded = open === id;
    return (
      <View>
        <Text className={label}>{title}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={chosen.length > 0 ? `${title}: ${chosen.join(", ")}` : `${title}: choose`}
          accessibilityState={{ expanded }}
          onPress={() => setOpen(expanded ? null : id)}
          className="min-h-[44px] flex-row items-center gap-inline rounded-control bg-input px-4 py-3 active:opacity-80"
        >
          <Text className={cn("flex-1 text-base", chosen.length > 0 ? "text-foreground" : "text-muted-foreground")} numberOfLines={1}>
            {chosen.length > 0 ? chosen.join(", ") : many ? "Choose one or more" : "Choose"}
          </Text>
          <SymbolView {...symbolProps(expanded ? "chevron.up" : "chevron.down")} size={18} tintColor={c.mutedForeground} />
        </Pressable>
        {expanded ? (
          <View className="flex-row flex-wrap gap-stack pt-stack">
            {all.map((value) => (
              <Chip
                key={value}
                label={value}
                selected={chosen.includes(value)}
                onPress={() => {
                  tick();
                  press(value);
                  if (!many) setOpen(null);
                }}
              />
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View className="gap-item">
      <View>
        <Text className={label}>
          Photos ({photos.length} of {maxPhotos})
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: space.margin, gap: space.stack }}
          style={{ marginHorizontal: -space.margin }}
        >
          {photos.map((photo, index) => (
            <View key={photo.uri} style={{ width: TILE, height: TILE }}>
              <Image
                source={{ uri: photo.uri }}
                contentFit="cover"
                accessibilityLabel={`Photo ${index + 1}`}
                style={{ width: TILE, height: TILE, borderRadius: radius.control, backgroundColor: c.muted }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove photo ${index + 1}`}
                onPress={() => setPhotos((list) => list.filter((other) => other !== photo))}
                className="absolute right-0 top-0 h-[44px] w-[44px] items-end p-[4px] active:opacity-70"
              >
                <View className="h-[24px] w-[24px] items-center justify-center rounded-full bg-card">
                  <SymbolView {...symbolProps("xmark")} size={14} tintColor={c.foreground} />
                </View>
              </Pressable>
            </View>
          ))}
          {photos.length < maxPhotos ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add a photo"
              onPress={() => void addPhoto()}
              className="items-center justify-center rounded-control bg-secondary active:opacity-80"
              style={{ width: TILE, height: TILE }}
            >
              <SymbolView {...symbolProps("camera")} size={24} tintColor={c.mutedForeground} />
              <Text className="pt-inline text-[13px] leading-[18px] text-muted-foreground">Add photo</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </View>
      <View>
        <Text className={label}>Name</Text>
        <Input value={name} onChangeText={setName} accessibilityLabel="Name" placeholder="What is it?" maxLength={100} />
      </View>
      <View>
        <Text className={label}>Description</Text>
        <Input
          value={description}
          onChangeText={setDescription}
          accessibilityLabel="Description"
          placeholder="Its story, size, and anything worth knowing"
          multiline
          maxLength={2000}
          textAlignVertical="top"
          className="min-h-[96px]"
        />
      </View>
      {select("category", "Category", categories, category ? [category] : [], setCategory, false)}
      {select("condition", "Condition", CONDITIONS, condition ? [condition] : [], setCondition, false)}
      {select("value", "Value", PRICES, price ? [price] : [], setPrice, false)}

      <View className="mt-item border-t border-border pt-item">
        <Text accessibilityRole="header" className={heading}>
          What you'd like in return
        </Text>
      </View>
      {select("wantsCategories", "Categories", state.data.categories, wantsCategories, (value) => setWantsCategories((list) => toggled(list, value)), true)}
      {select("wantsConditions", "Condition", CONDITIONS, wantsConditions, (value) => setWantsConditions((list) => toggled(list, value)), true)}
      {select("wantsValue", "Value", PRICES, wantsPrices, (value) => setWantsPrices((list) => toggled(list, value)), true)}
      <View>
        <Text className={label}>Anything else (optional)</Text>
        <Input
          value={wantsDescription}
          onChangeText={setWantsDescription}
          accessibilityLabel="Anything else you'd like in return"
          placeholder="Something specific you're hoping for"
          multiline
          maxLength={1000}
          textAlignVertical="top"
          className="min-h-[72px]"
        />
      </View>

      {problem ? (
        <Text accessibilityLiveRegion="polite" className="text-[15px] leading-5 text-destructive">
          {problem}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={saveLabel}
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        onPress={() => void save()}
        className="mt-stack min-h-[50px] flex-row items-center justify-center rounded-control bg-primary px-4 active:opacity-90"
      >
        {busy ? <ActivityIndicator color={c.primaryForeground} /> : <Text className="text-[17px] font-semibold text-primary-foreground">{saveLabel}</Text>}
      </Pressable>
    </View>
  );
}
