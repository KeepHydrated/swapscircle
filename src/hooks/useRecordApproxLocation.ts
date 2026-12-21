import { useEffect } from "react";

import { supabase } from "@/integrations/supabase/client";
import type { ApproxLocation } from "@/lib/approx-location";
import { isProfileId } from "@/lib/profile-url";

/** Once per browser session, saves the signed-in person's approximate city for staff to see. */
export function useRecordApproxLocation(userId: string | null | undefined) {
  useEffect(() => {
    if (!userId || !isProfileId(userId)) return;
    const key = `approx-location-saved:${userId}`;
    if (sessionStorage.getItem(key)) return;
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (cancelled || data.session?.user.id !== userId) return;
        const response = await fetch("/api/approx-location");
        if (!response.ok) return;
        const place = (await response.json()) as ApproxLocation;
        if (!place.city && !place.region && !place.country) return;
        const { error } = await supabase.rpc("record_approx_location", {
          p_city: place.city ?? "",
          p_region: place.region ?? "",
          p_country: place.country ?? "",
        });
        if (!error) sessionStorage.setItem(key, "1");
      } catch {
        // best effort: the next visit tries again
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);
}
