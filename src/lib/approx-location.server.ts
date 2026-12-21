import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { approxLocationOf } from "./approx-location";

/** Saves the caller's approximate city for staff to see. Never fails the request it rides on. */
export async function saveApproxLocation(supabase: SupabaseClient<Database>, request: Request): Promise<void> {
  try {
    const place = approxLocationOf(request);
    if (!place.city && !place.region && !place.country) return;
    const { error } = await supabase.rpc("record_approx_location", {
      p_city: place.city ?? "",
      p_region: place.region ?? "",
      p_country: place.country ?? "",
    });
    if (error) console.error("approx location not saved", error.message);
  } catch (error) {
    console.error("approx location not saved", error);
  }
}
