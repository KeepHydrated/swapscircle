# Architecture Rules

- The other-person profile uses window scrolling so its tabs can remain sticky; Settings uses a viewport-height layout with independently scrolling content to keep navigation stationary; other pages retain the standard MainLayout overflow behavior.
- Keep posting guidelines in PostingRulesContent shared by the page and posting-form dialog so their rules stay identical.
- The single `/admin` page uses AdminLayout and AdminNav tabs for Users, Items, Reports, Analytics, and Support, with a constrained desktop sidebar/content grid and compact mobile navigation; there are no separate legacy admin URLs.
- The `/admin` page uses the viewport-height layout (h-dvh, main overflow-hidden) so the header and left tab navigation stay frozen and only the active tab's content scrolls.
- AdminLayout forwards wheel scrolling over stationary page areas to the active tab's visible scrolling pane; nested scrollers and open dialogs retain native scrolling to avoid moving the page behind popups.
- Support fills the available admin pane with constrained grid rows; only its conversation list and messages scroll so the panels and reply input stay stationary.
- Space on the admin page (including after clicking main or nested content tabs, even when the browser does not focus them) scrolls the active content pane by a page; Shift+Space reverses; focused form fields, buttons and links elsewhere keep native behavior.
- Sample item detail pages receive display data through router state only for non-UUID IDs; real UUID listings always load from Supabase to keep sample and live data separate.
- Item detail owner information reads public profiles, reviews and completed trades for real listings; sample routes may carry the popup's owner display data through router state so practice data never overrides a real listing.
- Admin sample reports are labeled local fixtures; moderation actions on them update local state only so practice cannot affect real accounts or listings.
- Report product popups use ExploreItemModal; sample products receive local owner details, while real listings retain the normal owner lookup to avoid mixing sample and live profile data.
- Admin side popups embed OtherPersonProfile with an explicit user ID and no MainLayout, so items and reviews match the actual page without duplicate site navigation.
- Every item like control uses ItemLikeIcon and batches aggregate-only count requests; successful like/unlike save paths notify the shared count cache so cards and popups agree without exposing liker identities.
- Public item_like_totals contains only item IDs and distinct-person totals, maintained by a restricted trigger; get_item_like_counts runs as the caller so public counts require no public access to raw likes.
- Trade history renders borderless stacked summaries with reviews below and horizontal dividers; keep item, profile, chat and review actions connected to their existing handlers.
- The app runs on TanStack Start: page components stay in src/pages and thin files in src/routes mount them (with RequireAuth where the page needs sign-in); navigation imports come from @/lib/router-compat so existing call sites keep working.
- The root route renders the app shell inside ClientOnly because pages read browser storage and sign-in state while rendering; only the head tags are server-rendered.
- Server-side logic the app calls lives in src/lib/*.functions.ts; functions that need the Supabase service-role key stay as Supabase Edge Functions because that key is not stored in Lovable.
