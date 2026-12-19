import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const mocks = vi.hoisted(() => ({ rows: vi.fn(), blocked: vi.fn(), follow: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (options: unknown) => options }));
vi.mock("@/lib/api-route", () => ({
  apiPost: (config: unknown) => config, apiPatch: (config: unknown) => config, apiDelete: (config: unknown) => config,
  apiHandlers: (...configs: unknown[]) => configs,
  apiError: (status: number, message: string) => Object.assign(new Error(message), { status }),
}));
vi.mock("@/lib/friendship.server", () => ({ requestsBetween: mocks.rows, blockedEitherWay: mocks.blocked }));
vi.mock("@/lib/follows.server", () => ({ insertFollow: mocks.follow }));

import { Route } from "@/routes/api/public/users.$id.friendship";

type Operation = { name: string; handler: (context: { input: { id: string; accept?: boolean }; userId: string; supabase: SupabaseClient<Database> }) => Promise<unknown> };
const operations = (Route as unknown as { server: { handlers: Operation[] } }).server.handlers;
function operation(name: string) {
  const found = operations.find((op) => op.name === name);
  if (!found) throw new Error(`Missing ${name}`);
  return found.handler;
}
function client() {
  const writes: { table: string; action: string; value?: unknown }[] = [];
  const filters: unknown[][] = [];
  const from = (table: string) => {
    const query = {
      insert: async (value: unknown) => { writes.push({ table, action: "insert", value }); return { error: null }; },
      update: (value: unknown) => { writes.push({ table, action: "update", value }); return query; },
      delete: () => { writes.push({ table, action: "delete" }); return query; },
      eq: (...args: unknown[]) => { filters.push(args); return query; },
      in: () => query,
      select: () => query,
      maybeSingle: async () => ({ error: null, data: { id: "other" } }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ error: null, data: [{ id: "request" }] }).then(resolve),
    };
    return query;
  };
  return { supabase: { from } as unknown as SupabaseClient<Database>, writes, filters };
}
beforeEach(() => { vi.resetAllMocks(); mocks.rows.mockResolvedValue([]); mocks.blocked.mockResolvedValue(false); mocks.follow.mockResolvedValue(true); });

describe("older phone friend actions follow too", () => {
  it("Add friend follows its recipient while keeping the old response", async () => {
    const { supabase } = client();
    expect(await operation("requestFriend")({ supabase, userId: "me", input: { id: "other" } })).toEqual({ friendship: "requested" });
    expect(mocks.follow).toHaveBeenCalledExactlyOnceWith(supabase, "me", "other");
  });
  it("accepting follows back, while declining does not", async () => {
    const { supabase } = client();
    expect(await operation("answerFriendRequest")({ supabase, userId: "me", input: { id: "other", accept: true } })).toEqual({ friendship: "friends" });
    expect(mocks.follow).toHaveBeenCalledExactlyOnceWith(supabase, "me", "other");
    mocks.follow.mockClear();
    await operation("answerFriendRequest")({ supabase, userId: "me", input: { id: "other", accept: false } });
    expect(mocks.follow).not.toHaveBeenCalled();
  });
  it("removing a friend removes only the caller's follow", async () => {
    const { supabase, writes, filters } = client();
    expect(await operation("removeFriendship")({ supabase, userId: "me", input: { id: "other" } })).toEqual({ friendship: "none" });
    expect(writes).toContainEqual({ table: "profile_follows", action: "delete" });
    expect(filters).toEqual([["follower_id", "me"], ["following_id", "other"]]);
  });
  it("does not follow back across a block", async () => {
    mocks.blocked.mockResolvedValue(true);
    const { supabase, writes } = client();
    await expect(operation("answerFriendRequest")({ supabase, userId: "me", input: { id: "other", accept: true } })).rejects.toMatchObject({ status: 409 });
    expect(mocks.follow).not.toHaveBeenCalled();
    expect(writes).toEqual([]);
  });
});