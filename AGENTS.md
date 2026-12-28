# Architecture Rules

- The other-person profile uses window scrolling so its tabs can remain sticky; Settings uses a viewport-height layout with independently scrolling content to keep navigation stationary; other pages retain the standard MainLayout overflow behavior.
- Keep posting guidelines in PostingRulesContent shared by the page and posting-form dialog so their rules stay identical.
- The single `/admin` page uses AdminLayout and AdminNav tabs for Users, Items, Reports, Analytics, and Support, with a constrained desktop sidebar/content grid and compact mobile navigation; there are no separate legacy admin URLs.
- The `/admin` page uses the viewport-height layout (h-dvh, main overflow-hidden) so the header and left tab navigation stay frozen and only the active tab's content scrolls.
- AdminLayout forwards wheel scrolling over stationary page areas to the active tab's visible scrolling pane; nested scrollers and open dialogs retain native scrolling to avoid moving the page behind popups.
- Support fills the available admin pane with constrained grid rows; only its conversation list and messages scroll so the panels and reply input stay stationary.
- Space on the admin page (including after clicking main or nested content tabs, even when the browser does not focus them) scrolls the active content pane by a page; Shift+Space reverses; focused form fields, buttons and links elsewhere keep native behavior.
- Item detail owner information reads public profiles, reviews and completed trades; item pages load only real listings by UUID, and any other ID shows not found.
- Report product popups use ExploreItemModal with the normal owner lookup.
- Admin side popups embed OtherPersonProfile with an explicit user ID and no MainLayout, so items and reviews match the actual page without duplicate site navigation.
- Every item like control uses ItemLikeIcon and batches aggregate-only count requests; successful like/unlike save paths notify the shared count cache so cards and popups agree without exposing liker identities; only a listing's owner can list who liked it, through the owner-checked listItemLikers operation.
- Public item_like_totals contains only item IDs and distinct-person totals, maintained by a restricted trigger; get_item_like_counts runs as the caller so public counts require no public access to raw likes.
- Trade history renders borderless stacked summaries with reviews below and horizontal dividers; keep item, profile, chat and review actions connected to their existing handlers.
- The app runs on TanStack Start: page components stay in src/pages and thin files in src/routes mount them (with RequireAuth where the page needs sign-in); navigation imports come from @/lib/router-compat so existing call sites keep working.
- The root route renders the app shell inside ClientOnly because pages read browser storage and sign-in state while rendering; only the head tags are server-rendered.
- Server-side logic the app calls lives in src/lib/*.functions.ts; functions that need the Supabase service-role key stay as Supabase Edge Functions because that key is not stored in Lovable.
- The phone app lives in expo/ (Expo Router, NativeWind) and reads and writes only through zod-declared operations in src/routes/api/public/ via the generated expo/lib/api.gen.ts, so installed builds keep working when tables change.
- Following lives in profile_follows (follower, following) and replaces friend requests everywhere; the friend_requests table and its phone operations stay only so app builds made before the switch keep working.
- public_profiles is an owner-rights view over profiles that exposes only name, username, photo, bio, join date and opt-in location (signed-in callers only) to everyone, signed out included; profiles itself stays owner-and-staff only so contact details never leak.
- A member's approximate place comes from the hosting network's request data (approxLocationOf) and is saved only through record_approx_location into member_approx_locations, which only staff can read; the website records it once per browser session and the phone on getMyProfile, so installed builds need no update.

- No sample or demo fixtures in app code (web or expo): lists render their empty state rather than made-up fallback data, so nothing fake can reach real users.