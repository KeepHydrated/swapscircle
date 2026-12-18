import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { friendshipFrom } from "@/lib/api-schemas/profile";

type Client = SupabaseClient<Database>;

// Every friend request between two people, whichever of them sent it.
export async function requestsBetween(supabase: Client, me: string, other: string) {
  const { data, error } = await supabase
    .from("friend_requests")
    .select("id, requester_id, recipient_id, status")
    .or(`and(requester_id.eq.${me},recipient_id.eq.${other}),and(requester_id.eq.${other},recipient_id.eq.${me})`)
    .limit(50);
  if (error) throw error;
  return data;
}

// True when either person has blocked the other.
export async function blockedEitherWay(supabase: Client, me: string, other: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("blocked_users")
    .select("blocker_id")
    .or(`and(blocker_id.eq.${me},blocked_id.eq.${other}),and(blocker_id.eq.${other},blocked_id.eq.${me})`)
    .limit(1);
  if (error) throw error;
  return data.length > 0;
}

// Where the signed-in person stands with someone: null for themselves and across a block, where no friend action is offered.
export async function friendshipWith(supabase: Client, me: string, other: string) {
  if (me === other) return null;
  const [rows, blocked] = await Promise.all([requestsBetween(supabase, me, other), blockedEitherWay(supabase, me, other)]);
  return blocked ? null : friendshipFrom(rows, me);
}

// Tells someone about a friend request or its acceptance the way the website does. A failed notice never fails the action.
export async function notifyFriend(supabase: Client, me: string, other: string, accepted: boolean) {
  try {
    const profile = await supabase.from("profiles").select("name, username").eq("id", me).maybeSingle();
    const name = profile.data?.name || profile.data?.username || "Someone";
    const { error } = await supabase.rpc("notify_user", {
      p_user_id: other,
      p_type: "comment",
      p_reference_id: other,
      p_message: accepted ? `Friend request accepted: ${name} accepted your friend request.` : `New friend request: ${name} sent you a friend request.`,
      p_action_taken: accepted ? "friend_accepted" : "friend",
    });
    if (error) console.error("Friend notification failed", error);
  } catch (error) {
    console.error("Friend notification failed", error);
  }
}

// The people whose friend requests wait for this person's answer, each once, leaving out anyone on either side of a block.
export async function incomingRequesterIds(supabase: Client, me: string): Promise<string[]> {
  const [requests, blocks] = await Promise.all([
    supabase.from("friend_requests").select("requester_id").eq("recipient_id", me).eq("status", "pending").limit(1000),
    supabase.from("blocked_users").select("blocker_id, blocked_id").or(`blocker_id.eq.${me},blocked_id.eq.${me}`).limit(1000),
  ]);
  if (requests.error) throw requests.error;
  if (blocks.error) throw blocks.error;
  const blocked = new Set(blocks.data.flatMap((row) => [row.blocker_id, row.blocked_id]));
  return [...new Set(requests.data.map((row) => row.requester_id).filter((id) => id && id !== me && !blocked.has(id)))];
}
