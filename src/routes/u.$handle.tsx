import { useEffect, useState } from "react";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import RequireAuth from "@/components/auth/RequireAuth";
import MainLayout from "@/components/layout/MainLayout";
import OtherPersonProfile from "@/pages/OtherPersonProfile";
import { isProfileId, profileHandleFor, profileIdForHandle } from "@/lib/profile-url";

export const Route = createFileRoute("/u/$handle")({
  head: () => ({ meta: [{ title: "Profile — SwapsCircle" }] }),
  component: () => (
    <RequireAuth>
      <ProfileByHandle />
    </RequireAuth>
  ),
});

type Found = { handle: string; id: string | null; cleaner?: string };

function ProfileByHandle() {
  const { handle } = Route.useParams();
  const [found, setFound] = useState<Found | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      const id = await profileIdForHandle(handle).catch(() => null);
      // An address that still carries the long ID moves to the person's username.
      const cleaner = id && isProfileId(handle) ? await profileHandleFor(id).catch(() => id) : undefined;
      if (live) setFound({ handle, id, ...(cleaner && cleaner !== handle ? { cleaner } : {}) });
    })();
    return () => {
      live = false;
    };
  }, [handle]);

  if (!found || found.handle !== handle) return <MainLayout><div className="min-h-[60vh]" /></MainLayout>;
  if (found.cleaner) return <Navigate to="/u/$handle" params={{ handle: found.cleaner }} replace />;
  if (!found.id) {
    return (
      <MainLayout>
        <p className="py-24 text-center text-muted-foreground">Profile not found</p>
      </MainLayout>
    );
  }
  return <OtherPersonProfile profileUserId={found.id} />;
}
