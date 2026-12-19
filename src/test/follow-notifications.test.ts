import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const mocks = vi.hoisted(() => ({ from: vi.fn(), notify: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));
vi.mock("@/services/notificationService", () => ({ createFollowNotification: mocks.notify }));

import { followPerson } from "@/lib/follows";
import { insertFollow } from "@/lib/follows.server";
import { friendProfiles } from "@/lib/friends.server";

beforeEach(() => vi.resetAllMocks());

describe("website follow notifications", () => {
  it("sends a notice for a newly saved follow, including Follow back", async () => {
    mocks.from.mockReturnValueOnce({ insert: vi.fn().mockResolvedValue({ error: null }) });
    mocks.from.mockReturnValueOnce({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { username: "Nadia" } }) }) }) });
    expect(await followPerson("me", "other")).toBe(true);
    expect(mocks.notify).toHaveBeenCalledExactlyOnceWith("other", "Nadia", "me");
  });
  it("does not notify when a stale button tries an existing follow", async () => {
    mocks.from.mockReturnValue({ insert: vi.fn().mockResolvedValue({ error: { code: "23505" } }) });
    expect(await followPerson("me", "other")).toBe(false);
    expect(mocks.notify).not.toHaveBeenCalled();
  });
});

describe("phone follow notifications", () => {
  it("notifies once for a new follow but not for a duplicate", async () => {
    const insert = vi.fn().mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: { code: "23505" } });
    const rpc = vi.fn().mockResolvedValue({ error: null });
    const client = {
      from: (table: string) => table === "profile_follows" ? { insert } : { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { username: "Nadia" } }) }) }) },
      rpc,
    } as unknown as SupabaseClient<Database>;
    expect(await insertFollow(client, "me", "other")).toBe(true);
    expect(await insertFollow(client, "me", "other")).toBe(false);
    expect(rpc).toHaveBeenCalledOnce();
    expect(rpc).toHaveBeenCalledWith("notify_user", expect.objectContaining({ p_user_id: "other", p_action_taken: "follower" }));
  });
});

describe("people list order", () => {
  it("keeps newest-first IDs for follows but retains alphabetical legacy lists", async () => {
    const client = { from: () => ({ select: () => ({ in: async () => ({ error: null, data: [
      { id: "old", username: "Amy", avatar_url: null }, { id: "new", username: "Zoe", avatar_url: null },
    ] }) }) }) } as unknown as SupabaseClient<Database>;
    expect((await friendProfiles(client, ["new", "old"], true)).map((p) => p.userId)).toEqual(["new", "old"]);
    expect((await friendProfiles(client, ["new", "old"])).map((p) => p.userId)).toEqual(["old", "new"]);
  });
});