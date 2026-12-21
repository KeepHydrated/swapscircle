import { supabase } from "@/integrations/supabase/client";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isProfileId = (value: string) => UUID_RE.test(value);

/** The short name a profile address uses: the username when exactly this person has it, else their ID. */
export function pickProfileHandle(id: string, username: string | null | undefined, ownerIds: string[]): string {
  const name = username?.trim();
  if (!name || isProfileId(name)) return id;
  return ownerIds.length === 1 && ownerIds[0] === id ? name : id;
}

async function idsWithUsername(username: string): Promise<string[]> {
  const { data } = await supabase.from("public_profiles").select("id").eq("username", username).limit(2);
  return (data ?? []).map((row) => row.id).filter((id): id is string => typeof id === "string");
}

/** The handle for a person's ID, for the address bar. */
export async function profileHandleFor(id: string): Promise<string> {
  const { data } = await supabase.from("public_profiles").select("username").eq("id", id).maybeSingle();
  const username = data?.username;
  if (!username) return id;
  return pickProfileHandle(id, username, await idsWithUsername(username));
}

/** The person's ID when an in-app link still carries it (the old long address, or /u/<id>), else null. */
export function profileIdInLink(to: string): string | null {
  const [path = "", query = ""] = (to.split("#")[0] ?? "").split("?");
  if (path === "/other-person-profile") {
    const id = new URLSearchParams(query).get("userId");
    return id && isProfileId(id) ? id : null;
  }
  const short = /^\/u\/([^/]+)$/.exec(path)?.[1];
  return short && isProfileId(short) ? short : null;
}

const handles = new Map<string, string>();
const pending = new Map<string, Promise<string>>();

/** A handle already looked up in this visit, so a link can show the short address at once. */
export const knownProfileHandle = (id: string) => handles.get(id);

/** The handle for a person's ID, looked up once per visit; falls back to the ID when the lookup fails. */
export function resolveProfileHandle(id: string): Promise<string> {
  const known = handles.get(id);
  if (known) return Promise.resolve(known);
  let lookup = pending.get(id);
  if (!lookup) {
    lookup = profileHandleFor(id)
      .then((handle) => { handles.set(id, handle); return handle; })
      .catch(() => id)
      .finally(() => { pending.delete(id); });
    pending.set(id, lookup);
  }
  return lookup;
}

/** The person a handle in the address points at, or null when nobody has it. */
export async function profileIdForHandle(handle: string): Promise<string | null> {
  if (isProfileId(handle)) return handle;
  const ids = await idsWithUsername(handle);
  return ids.length === 1 ? (ids[0] ?? null) : null;
}

/** A link to share for a profile: the clean address when it is already showing, else one that leads to it. */
export function profileShareUrl(userId: string | null | undefined): string {
  if (typeof window === "undefined") return `/u/${userId ?? ""}`;
  const { origin, pathname } = window.location;
  return pathname.startsWith("/u/") ? `${origin}${pathname}` : `${origin}/u/${userId ?? ""}`;
}
