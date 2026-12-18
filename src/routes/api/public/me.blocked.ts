import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { BlockedPerson } from "@/lib/api-schemas/settings";

export const Route = createFileRoute("/api/public/me/blocked")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listBlockedPeople",
        summary: "The people the signed-in person blocked, newest first.",
        output: z.object({ people: z.array(BlockedPerson) }),
        handler: async ({ supabase, userId }) => {
          const blocks = await supabase
            .from("blocked_users")
            .select("blocked_id")
            .eq("blocker_id", userId)
            .order("created_at", { ascending: false })
            .limit(500);
          if (blocks.error) throw blocks.error;
          const ids = blocks.data.map((block) => block.blocked_id);
          if (ids.length === 0) return { people: [] };
          const profiles = await supabase.from("public_profiles").select("id, username, name, avatar_url").in("id", ids);
          if (profiles.error) throw profiles.error;
          const byId = new Map(profiles.data.map((profile) => [profile.id, profile]));
          return {
            people: ids.map((id) => {
              const profile = byId.get(id);
              return {
                userId: id,
                name: profile?.username || profile?.name || "SwapsCircle member",
                avatarUrl: profile?.avatar_url ?? null,
              };
            }),
          };
        },
      }),
    ),
  },
});
