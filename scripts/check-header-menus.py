import asyncio, json, re
src=open('/dev-server/scripts/check-admin-user-locations.py').read().split("async def main():")[0]
exec(src)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        ctx = await b.new_context(viewport={"width": 1280, "height": 800})
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(session))})")
        await ctx.route(re.compile(r"supabase\.co/rest/v1/"), rest)
        await ctx.route(re.compile(r"supabase\.co/auth/v1/"), lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(user)))
        await ctx.route(re.compile(r"supabase\.co/(functions|storage|realtime)/"), lambda r: r.fulfill(status=200, content_type="application/json", body="{}"))
        pg = await ctx.new_page(); pg.on("pageerror", lambda e: print("PAGEERROR", str(e)[:300]))
        await pg.goto("http://localhost:8080/messages")
        try:
            banner = pg.locator("header")
            triggers = banner.locator('button[aria-haspopup="menu"]').filter(visible=True)
            await expect(triggers).to_have_count(2, timeout=15000)
            bell, avatar = triggers.nth(0), triggers.nth(1)
            notif = pg.get_by_role("menu").filter(has_text="Notifications")
            prof = pg.get_by_role("menu").filter(has_text="Log Out")
            await bell.click()
            await expect(notif).to_be_visible()
            # force past the open menu's click shield, the way a quick second click lands on the avatar
            await avatar.dispatch_event("pointerdown", {"button": 0, "pointerType": "mouse"})
            await expect(prof).to_be_visible()
            await expect(notif).to_have_count(0)
            await bell.dispatch_event("pointerdown", {"button": 0, "pointerType": "mouse"})
            await expect(notif).to_be_visible()
            await expect(prof).to_have_count(0)
            print("MENUS OK")
        except Exception as e:
            print("FAIL", str(e)[:500])
            print((await pg.locator("body").aria_snapshot())[:1500])
        await b.close()
asyncio.run(main())
