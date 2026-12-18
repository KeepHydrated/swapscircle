# Roadmap

- [x] Combine Users, Reports, Analytics, and Support into tabs on `/admin`.
- [x] Redirect legacy admin URLs to their matching tabs.
- [x] Verify legacy redirects and the preview build; update project guidance.
- [ ] Check signed-in tab clicks — blocked because the user-managed Supabase backend cannot mint a sandbox session.

## Like counts
- [x] Add secure aggregate totals and share count display across all item hearts.
- [x] Refresh totals after likes/unlikes and verify cards and popups on desktop/mobile.

## Phone app
- [x] Add the phone app with Browse (search, categories) and listing pages.
- [ ] Connect live listings and sign-in — waits on the phone's Supabase client, which is generated at the start of the next run; then run the supabase-auth-expo install.
- [ ] Likes, trades and chat, own profile and posting an item on the phone.
