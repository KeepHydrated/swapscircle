import { router, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/app/Avatar";
import { Notice } from "@/components/app/Notice";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ApiError, getMyProfile, updateMyProfile } from "@/lib/api.gen";
import { pickPhoto, photoPickerAvailable, type PickedPhoto } from "@/lib/photo-picker";
import { useSession } from "@/lib/supabase-auth";
import { space, useThemeColors } from "@/lib/theme";
import { useLoaded } from "@/lib/use-loaded";

const USERNAME = /^[a-zA-Z0-9_]{2,20}$/;
const ZIP = /^(\d{5}(-\d{4})?)?$/;
const BIO_LIMIT = 500;

export default function EditProfileScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const { state, reload } = useLoaded(getMyProfile, Boolean(session));
  const loaded = state.status === "ready" ? state.data : null;
  const [form, setForm] = useState<{ username: string; bio: string; zip: string } | null>(null);
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // The form starts from the saved profile once, so a reload on focus never overwrites what was typed.
  useEffect(() => {
    if (loaded && !form) setForm({ username: loaded.username, bio: loaded.bio ?? "", zip: loaded.location ?? "" });
  }, [loaded, form]);

  const changePhoto = async () => {
    if (!photoPickerAvailable) {
      setProblem("Update SwapsCircle to change your photo.");
      return;
    }
    try {
      const picked = await pickPhoto({ square: true });
      if (picked) setPhoto(picked);
      setProblem(null);
    } catch {
      setProblem("That photo couldn't be added. Try another one.");
    }
  };

  const save = async () => {
    if (!form || !loaded || busy) return;
    const username = form.username.trim();
    const bio = form.bio.trim();
    const zip = form.zip.trim();
    if (!USERNAME.test(username)) {
      setProblem("Usernames are 2 to 20 letters, numbers or underscores, with no spaces.");
      return;
    }
    if (bio.length > BIO_LIMIT) {
      setProblem(`Keep your bio to ${BIO_LIMIT} characters.`);
      return;
    }
    if (!ZIP.test(zip)) {
      setProblem("Enter a US ZIP code, like 78701, or leave it empty.");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      // Only what changed is sent, so an untouched field keeps its saved value.
      await updateMyProfile({
        ...(username !== loaded.username ? { username } : {}),
        ...(bio !== (loaded.bio ?? "") ? { bio } : {}),
        ...(zip !== (loaded.location ?? "") ? { location: zip } : {}),
        ...(photo ? { photo: photo.base64 } : {}),
      });
      if (router.canGoBack()) router.back();
      else router.replace("/profile");
    } catch (error) {
      setProblem(
        error instanceof ApiError && error.status === 409
          ? "That username is taken. Try another one."
          : "Your profile wasn't saved. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const label = "pb-inline text-[13px] font-semibold leading-[18px] text-muted-foreground";

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: "Edit profile",
          headerShadowVisible: false,
          headerBackButtonDisplayMode: "minimal",
          headerStyle: Platform.OS === "web" ? { backgroundColor: c.background } : undefined,
          contentStyle: { backgroundColor: c.background },
        }}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.group, gap: space.item, flexGrow: 1 }}
      >
        {!session ? (
          <Notice title="Log in to edit your profile" body="Your profile appears once you are logged in.">
            <Button onPress={() => router.push("/login")}>Log in</Button>
          </Notice>
        ) : state.status === "failed" ? (
          <Notice title="Your profile didn't load" body="Check your connection and try again.">
            <Button onPress={() => void reload()}>Try again</Button>
          </Notice>
        ) : state.status === "unavailable" ? (
          <Notice title="Your profile isn't available here" body="It appears once the app is connected to SwapsCircle." />
        ) : !form || !loaded ? (
          <View className="gap-item">
            <View className="h-[88px] w-[88px] self-center rounded-full bg-muted" />
            <View className="h-[44px] rounded-control bg-muted" />
            <View className="h-[96px] rounded-control bg-muted" />
            <View className="h-[44px] rounded-control bg-muted" />
          </View>
        ) : (
          <>
            <View className="items-center gap-stack">
              <Avatar name={form.username || loaded.name} url={photo ? photo.uri : loaded.avatarUrl} size={88} />
              <Button variant="ghost" onPress={() => void changePhoto()}>
                Change photo
              </Button>
            </View>
            <View>
              <Text className={label}>Username</Text>
              <Input
                value={form.username}
                onChangeText={(username) => setForm({ ...form, username })}
                accessibilityLabel="Username"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={20}
              />
            </View>
            <View>
              <Text className={label}>Bio</Text>
              <Input
                value={form.bio}
                onChangeText={(bio) => setForm({ ...form, bio })}
                accessibilityLabel="Bio"
                multiline
                maxLength={BIO_LIMIT}
                textAlignVertical="top"
                className="min-h-[96px]"
              />
            </View>
            <View>
              <Text className={label}>ZIP code</Text>
              <Input
                value={form.zip}
                onChangeText={(zip) => setForm({ ...form, zip })}
                accessibilityLabel="ZIP code"
                keyboardType="numbers-and-punctuation"
                maxLength={10}
              />
            </View>
            {problem ? (
              <Text accessibilityLiveRegion="polite" className="text-[15px] leading-5 text-destructive">
                {problem}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy, busy }}
              disabled={busy}
              onPress={() => void save()}
              className="mt-stack min-h-[50px] flex-row items-center justify-center rounded-control bg-primary px-4 active:opacity-90"
            >
              {busy ? (
                <ActivityIndicator color={c.primaryForeground} />
              ) : (
                <Text className="text-[17px] font-semibold text-primary-foreground">Save</Text>
              )}
            </Pressable>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
