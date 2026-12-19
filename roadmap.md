# Roadmap

## Follow review
- [x] Keep legacy phone actions connected to following.
- [x] Send exactly one notice from every new-follow action.
- [x] Preserve newest-first order in phone follower/following lists and verify regression tests.

- [x] Combine Users, Reports, Analytics, and Support into tabs on `/admin`.
- [x] Redirect legacy admin URLs to their matching tabs.
- [x] Verify legacy redirects and the preview build; update project guidance.
- [ ] Check signed-in tab clicks — blocked because the user-managed Supabase backend cannot mint a sandbox session.

## Like counts
- [x] Add secure aggregate totals and share count display across all item hearts.
- [x] Refresh totals after likes/unlikes and verify cards and popups on desktop/mobile.

## Phone app
- [x] Add the phone app with Browse (search, categories) and listing pages.
- [x] Connect live listings (account link installed; the phone preview picks it up once this save is live).
- [x] Bottom bar with Browse, Likes, Messages and Profile; log in, liking a listing, trade chat.
- [ ] Check the signed-in phone pages with a real account — blocked because no test login is available here.
- [x] Post tab and Edit item page on the phone, with a compact form.
- [ ] Report and block on the phone for other people's listings and chats (needed before the App Store).
- [ ] Suggesting and finalizing trades and sign-up on the phone.
- [ ] Before store submission: privacy policy screen and public privacy/deletion pages.
