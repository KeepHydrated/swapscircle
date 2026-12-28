import { useEffect, useState } from "react";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import RequireAuth from "@/components/auth/RequireAuth";
import MainLayout from "@/components/layout/MainLayout";
import { useSearchParams } from "@/lib/router-compat";
import { isProfileId, profileHandleFor } from "@/lib/profile-url";

// The old profile address: people move to /u/<username>; anything else goes home.
export const Route = createFileRoute("/other-person-profile")({
  component: () => (
    <RequireAuth>
      <LegacyProfile />
    </RequireAuth>
  ),
});

function LegacyProfile() {
  const [params] = useSearchParams();
  const userId = params.get("userId");
  const real = !!userId && isProfileId(userId);
  const [handle, setHandle] = useState<string | null>(null);

  useEffect(() => {
    if (!real || !userId) return;
    let live = true;
    profileHandleFor(userId)
      .catch(() => userId)
      .then((value) => {
        if (live) setHandle(value);
      });
    return () => {
      live = false;
    };
  }, [real, userId]);

  if (!real) return <Navigate to="/" replace />;
  if (!handle) return <MainLayout><div className="min-h-[60vh]" /></MainLayout>;
  return <Navigate to="/u/$handle" params={{ handle }} replace />;
}
