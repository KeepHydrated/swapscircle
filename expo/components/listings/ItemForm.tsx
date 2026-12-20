import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { usePreventRemove } from "expo-router";
import { useRef, useState, type ReactNode, type RefObject } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { Chip } from "@/components/app/Chip";
import { Notice } from "@/components/app/Notice";
import { PhotoGrid } from "@/components/listings/PhotoGrid";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ApiError, getItemFormOptions, uploadItemPhoto, type CreateMyItemInput, type GetMyItemOutput, type SaveMyDraftInput } from "@/lib/api.gen";
import { tick } from "@/lib/haptics";
import { askToSaveDraft } from "@/lib/leave-prompt";
import { pickPhotos, photoPickerAvailable } from "@/lib/photo-picker";
import { symbolProps } from "@/lib/symbols";
import { radius, space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";
import { cn } from "@/lib/utils";

type Leaving = { ask: boolean; save: () => Promise<string | null>; discard: () => void };

/** Holds the person on a changed form and asks whether to keep it as a draft before they go. */
function LeaveGuard({ ask, leaving, finished }: { ask: boolean; leaving: RefObject<Leaving>; finished: RefObject<boolean> }) {
  usePreventRemove(ask, ({ repeat }) => {
    // Posting or saving a draft moves on by itself, which is not walking away.
    if (finished.current || !leaving.current.ask) return repeat();
    const { save, discard } = leaving.current;
    askToSaveDraft({ save, discard, leave: repeat });
  });
  return null;
}

export type ItemFormValues = CreateMyItemInput;
export type ItemDraftValues = SaveMyDraftInput;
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
  onSaveDraft,
  onDiscard,
  beforeSave,
  stepped = false,
}: {
  initial?: GetMyItemOutput;
  /** Asks one question at a time, for a new listing; a listing being changed shows everything at once. */
  stepped?: boolean;
  saveLabel: string;
  onSave: (values: ItemFormValues) => Promise<void>;
  /** Leaving a changed form asks whether to keep it as a draft; this saves whatever is filled in so far. */
  onSaveDraft?: (values: ItemDraftValues) => Promise<void>;
  /** Runs once everything is filled in; returning false stops the save, such as to ask a visitor to log in first. */
  beforeSave?: () => boolean;
  /** The person chose to leave without saving. */
  onDiscard?: () => void;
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
  const [subcategory, setSubcategory] = useState(initial?.subcategory ?? "");
  const [wantsSubs, setWantsSubs] = useState<Record<string, string[] | undefined>>(initial?.wantsSubcategories ?? {});
  const [wantsDescription, setWantsDescription] = useState(initial?.wantsDescription ?? "");
  const [busy, setBusy] = useState(false);
  // The question is asked from the latest answers, while the person is still on the form.
  const leaving = useRef<Leaving>({
    ask: false,
    save: async () => null,
    discard: () => {},
  });
  const untouched = useRef<string | null>(null);
  const finished = useRef(false);
  const [problem, setProblem] = useState<string | null>(null);
  // One set of choices is open at a time, so the form stays short.
  const [open, setOpen] = useState<string | null>(null);
  const [step, setStep] = useState(0);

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

  // An app that reaches an older SwapsCircle gets no sub-categories, and then asks for none.
  const subcategories = (state.data as { subcategories?: Record<string, string[]> }).subcategories ?? {};
  const ownSubs = subcategories[category] ?? [];
  const wantedWithSubs = wantsCategories.filter((wanted) => (subcategories[wanted]?.length ?? 0) > 0);

  const addPhoto = async () => {
    if (!photoPickerAvailable) {
      setProblem("Update SwapsCircle to add photos.");
      return;
    }
    try {
      // The picker lets the person choose as many as there is room left for.
      const picked = await pickPhotos(maxPhotos - photos.length);
      setPhotos((list) => [...list, ...picked.map(({ uri, base64 }) => ({ uri, base64 }))].slice(0, maxPhotos));
      setProblem(null);
    } catch {
      setProblem("Those photos couldn't be added. Try others.");
    }
  };


  const next = () => {
    const missing = questions[step]?.check() ?? null;
    setProblem(missing);
    if (!missing) setStep(step + 1);
  };

  const save = async () => {
    if (busy) return;
    const failing = questions.findIndex((question) => question.check() !== null);
    if (failing >= 0 || !condition || !price) {
      setProblem(questions[failing]?.check() ?? null);
      if (stepped && failing >= 0) setStep(failing);
      return;
    }
    setProblem(null);
    if (beforeSave && !beforeSave()) return;
    setBusy(true);
    try {
      const photoUrls = await uploadPhotos();
      // Posting leaves this form behind, which is not walking away from it.
      finished.current = true;
      await onSave({ ...filledIn(photoUrls), condition, priceRange: price });
    } catch {
      finished.current = false;
      setProblem("Your item wasn't saved. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  // New photos go up one at a time; each keeps its address, so trying again never uploads it twice.
  const uploadPhotos = async () => {
    const uploaded: Photo[] = [];
    for (const photo of photos) {
      uploaded.push(photo.url || !photo.base64 ? photo : { ...photo, url: (await uploadItemPhoto({ photo: photo.base64 })).url });
      setPhotos([...uploaded, ...photos.slice(uploaded.length)]);
    }
    return uploaded.flatMap((photo) => (photo.url ? [photo.url] : []));
  };
  const filledIn = (photoUrls: string[]) => ({
    name: name.trim(),
    description: description.trim(),
    category,
    photoUrls,
    wantsCategories,
    wantsConditions,
    wantsPriceRanges: wantsPrices,
    wantsDescription: wantsDescription.trim(),
    subcategory: ownSubs.includes(subcategory) ? subcategory : "",
    wantsSubcategories: Object.fromEntries(wantedWithSubs.map((wanted) => [wanted, wantsSubs[wanted] ?? []])),
  });

  // A draft keeps whatever is filled in so far. Resolves to what went wrong, or null once it is saved.
  const saveDraft = async (): Promise<string | null> => {
    if (!onSaveDraft) return null;
    try {
      const photoUrls = await uploadPhotos();
      finished.current = true;
      await onSaveDraft({ ...filledIn(photoUrls), condition, priceRange: price });
      return null;
    } catch (error) {
      finished.current = false;
      return error instanceof ApiError && error.status === 409
        ? "You already have 5 drafts. Post or delete one to save another."
        : "Your draft wasn't saved. Check your connection and try again.";
    }
  };
  const answers = JSON.stringify([
    photos.map((photo) => photo.uri),
    name,
    description,
    category,
    condition,
    price,
    wantsCategories,
    wantsConditions,
    wantsPrices,
    subcategory,
    wantsSubs,
    wantsDescription,
  ]);
  untouched.current ??= answers;
  leaving.current = {
    // Only something changed, with a photo or a name to recognise it by, is worth keeping.
    ask: Boolean(onSaveDraft) && !busy && answers !== untouched.current && (photos.length > 0 || name.trim().length > 0),
    save: saveDraft,
    discard: () => onDiscard?.(),
  };

  const label = "pb-inline text-[13px] font-semibold leading-[18px] text-muted-foreground";
  const heading = "text-[20px] font-bold leading-[25px] text-foreground";
  // A question is its own title; in the full form each field carries a small label instead.
  const labelled = (title: string, node: ReactNode) => (
    <View>
      {stepped ? null : <Text className={label}>{title}</Text>}
      {node}
    </View>
  );
  // In the full form: a field that shows what is chosen and opens its choices underneath when tapped.
  // As a question: the choices themselves, and picking a single one moves on.
  const select = <T extends string>(
    id: string,
    title: string,
    all: readonly T[],
    chosen: readonly T[],
    press: (value: T) => void,
    many: boolean,
  ) => {
    const expanded = stepped || open === id;
    const choices = (
      <View className={cn("flex-row flex-wrap gap-stack", stepped ? null : "pt-stack")}>
        {all.map((value) => (
          <Chip
            key={value}
            label={value}
            selected={chosen.includes(value)}
            onPress={() => {
              tick();
              press(value);
              if (many) return;
              // One question at a time: the choice stays put until Next is tapped.
              if (stepped) setProblem(null);
              else setOpen(null);
            }}
          />
        ))}
      </View>
    );
    if (stepped) return choices;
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
        {expanded ? choices : null}
      </View>
    );
  };

  const photosField = labelled(
    `Photos (${photos.length} of ${maxPhotos})`,
    <PhotoGrid photos={photos} max={maxPhotos} onChange={setPhotos} onAdd={() => void addPhoto()} />,
  );
  const nameField = labelled(
    "Name",
    <Input
      value={name}
      onChangeText={setName}
      accessibilityLabel="Name"
      placeholder={stepped ? "Road bike, denim jacket…" : "What is it?"}
      maxLength={100}
      autoFocus={stepped}
      returnKeyType={stepped ? "next" : undefined}
      onSubmitEditing={stepped ? next : undefined}
    />,
  );
  const descriptionField = labelled(
    "Description",
    <Input
      value={description}
      onChangeText={setDescription}
      accessibilityLabel="Description"
      placeholder="Its story, size, and anything worth knowing"
      multiline
      maxLength={2000}
      textAlignVertical="top"
      autoFocus={stepped}
      className={stepped ? "min-h-[140px]" : "min-h-[96px]"}
    />,
  );
  const categoryField = select(
    "category",
    "Category",
    categories,
    category ? [category] : [],
    (value) => {
      setCategory(value);
      if (value !== category) setSubcategory("");
    },
    false,
  );
  const subcategoryField = select(
    "subcategory",
    "Sub-category",
    ownSubs,
    ownSubs.includes(subcategory) ? [subcategory] : [],
    (value) => setSubcategory(value === subcategory ? "" : value),
    false,
  );
  const conditionField = select("condition", "Condition", CONDITIONS, condition ? [condition] : [], setCondition, false);
  const valueField = select("value", "Value", PRICES, price ? [price] : [], setPrice, false);
  const wantsCategoriesField = select(
    "wantsCategories",
    "Categories",
    state.data.categories,
    wantsCategories,
    (value) => setWantsCategories((list) => toggled(list, value)),
    true,
  );
  // The sub-categories of every category picked above, each under its category.
  const wantsSubsField = (
    <View className="gap-item">
      {wantedWithSubs.map((wanted) => (
        <View key={wanted}>
          {stepped ? <Text className={label}>{wanted}</Text> : null}
          {select(
            `wantsSubs:${wanted}`,
            `${wanted} sub-categories`,
            subcategories[wanted] ?? [],
            wantsSubs[wanted] ?? [],
            (value) => setWantsSubs((chosen) => ({ ...chosen, [wanted]: toggled(chosen[wanted] ?? [], value) })),
            true,
          )}
        </View>
      ))}
    </View>
  );
  const wantsConditionsField = select(
    "wantsConditions",
    "Condition",
    CONDITIONS,
    wantsConditions,
    (value) => setWantsConditions((list) => toggled(list, value)),
    true,
  );
  const wantsValueField = select("wantsValue", "Value", PRICES, wantsPrices, (value) => setWantsPrices((list) => toggled(list, value)), true);
  const wantsDescriptionField = labelled(
    "Anything else (optional)",
    <Input
      value={wantsDescription}
      onChangeText={setWantsDescription}
      accessibilityLabel="Anything else you'd like in return"
      placeholder="Something specific you're hoping for"
      multiline
      maxLength={1000}
      textAlignVertical="top"
      autoFocus={stepped}
      className={stepped ? "min-h-[140px]" : "min-h-[72px]"}
    />,
  );

  const problemText = problem ? (
    <Text accessibilityLiveRegion="polite" className="text-[15px] leading-5 text-destructive">
      {problem}
    </Text>
  ) : null;
  const primary = (text: string, onPress: () => void, className: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      className={cn("min-h-[50px] flex-row items-center justify-center rounded-control bg-primary px-4 active:opacity-90", className)}
    >
      {busy ? <ActivityIndicator color={c.primaryForeground} /> : <Text className="text-[17px] font-semibold text-primary-foreground">{text}</Text>}
    </Pressable>
  );

  const none = () => null;
  // Every question in the order it is asked, with what makes its answer complete.
  const questions: { title: string; hint?: string; body: ReactNode; check: () => string | null }[] = [
    {
      title: "Add photos of your item",
      hint: `${photos.length} of ${maxPhotos} added`,
      body: photosField,
      check: () => (photos.length === 0 ? "Add at least one photo." : null),
    },
    { title: "What is it?", body: nameField, check: () => (!name.trim() ? "Give your item a name." : null) },
    { title: "Tell people about it", body: descriptionField, check: () => (!description.trim() ? "Describe your item." : null) },
    {
      title: "Which category fits best?",
      // Its sub-categories open underneath once a category is picked, so both are answered in one place.
      body: (
        <View className="gap-item">
          {categoryField}
          {ownSubs.length > 0 ? (
            <View testID="own-subcategories" className="gap-stack border-t border-border pt-item">
              <Text className="text-[15px] leading-5 text-muted-foreground">Sub-category (optional)</Text>
              {subcategoryField}
            </View>
          ) : null}
        </View>
      ),
      check: () => (!category ? "Choose a category." : null),
    },
    { title: "What condition is it in?", body: conditionField, check: () => (!condition ? "Choose its condition." : null) },
    { title: "What's it worth?", body: valueField, check: () => (!price ? "Choose what it's worth." : null) },
    {
      title: "What would you trade it for?",
      hint: "Choose one or more.",
      // The sub-categories of each picked category open underneath, so both are answered in one place.
      body: (
        <View className="gap-item">
          {wantsCategoriesField}
          {wantedWithSubs.length > 0 ? (
            <View testID="wanted-subcategories" className="gap-stack border-t border-border pt-item">
              <Text className="text-[15px] leading-5 text-muted-foreground">Which kinds are you looking for?</Text>
              {wantsSubsField}
            </View>
          ) : null}
        </View>
      ),
      check: () => {
        if (wantsCategories.length === 0) return "Choose at least one category you'd trade it for.";
        if (wantedWithSubs.length === 0 || wantedWithSubs.some((wanted) => (wantsSubs[wanted]?.length ?? 0) > 0)) return null;
        return "Choose at least one sub-category you're looking for.";
      },
    },
    {
      title: "What condition would you accept?",
      hint: "Choose one or more.",
      body: wantsConditionsField,
      check: () => (wantsConditions.length === 0 ? "Choose at least one condition you'd accept." : null),
    },
    {
      title: "What value would you accept?",
      hint: "Choose one or more.",
      body: wantsValueField,
      check: () => (wantsPrices.length === 0 ? "Choose at least one value you'd accept." : null),
    },
    { title: "Anything specific you're hoping for?", hint: "Optional.", body: wantsDescriptionField, check: none },
  ];

  if (stepped) {
    const steps = questions;
    const at = Math.min(step, steps.length - 1);
    const current = steps[at];
    if (!current) return null;
    return (
      <View className="gap-item">
      <LeaveGuard ask={leaving.current.ask} leaving={leaving} finished={finished} />
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={`Question ${at + 1} of ${steps.length}`}
          accessibilityValue={{ min: 1, max: steps.length, now: at + 1 }}
          className="h-[4px] overflow-hidden rounded-full bg-secondary"
        >
          <View className="h-[4px] rounded-full bg-primary" style={{ width: `${((at + 1) / steps.length) * 100}%` }} />
        </View>
        <Text className="text-[13px] leading-[18px] text-muted-foreground">
          {at + 1} of {steps.length}
        </Text>
        <View className="gap-inline pb-stack">
          <Text accessibilityRole="header" className="text-[28px] font-bold leading-[34px] text-foreground">
            {current.title}
          </Text>
          {current.hint ? <Text className="text-[15px] leading-5 text-muted-foreground">{current.hint}</Text> : null}
        </View>
        <View key={at}>{current.body}</View>
        {problemText}
        <View className="mt-stack flex-row gap-stack">
          {at > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              disabled={busy}
              onPress={() => {
                setProblem(null);
                setStep(at - 1);
              }}
              className="min-h-[50px] items-center justify-center rounded-control bg-secondary px-5 active:opacity-80"
            >
              <Text className="text-[17px] font-semibold text-foreground">Back</Text>
            </Pressable>
          ) : null}
          {at === steps.length - 1 ? primary(saveLabel, () => void save(), "flex-1") : primary("Next", next, "flex-1")}
        </View>
      </View>
    );
  }

  return (
    <View className="gap-item">
      <LeaveGuard ask={leaving.current.ask} leaving={leaving} finished={finished} />
      {photosField}
      {nameField}
      {descriptionField}
      {categoryField}
      {ownSubs.length > 0 ? subcategoryField : null}
      {conditionField}
      {valueField}
      <View className="mt-item border-t border-border pt-item">
        <Text accessibilityRole="header" className={heading}>
          What you'd like in return
        </Text>
      </View>
      {wantsCategoriesField}
      {wantedWithSubs.length > 0 ? wantsSubsField : null}
      {wantsConditionsField}
      {wantsValueField}
      {wantsDescriptionField}
      {problemText}
      {primary(saveLabel, () => void save(), "mt-stack")}
    </View>
  );
}
