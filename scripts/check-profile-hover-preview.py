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
        pg.on("request", lambda r: print("REQ", r.url.split("/rest/v1/")[1][:110]) if "/rest/v1/" in r.url and ("public_profile" in r.url or "limit=3" in r.url) else None)
        await pg.goto("http://localhost:8080/messages")
        rating = pg.get_by_test_id("chat-partner-rating").filter(visible=True)
        try:
            await expect(rating).to_contain_text("0.0 (0)", timeout=15000)
            await rating.hover()
            card = pg.get_by_test_id("profile-preview")
            await expect(card).to_be_visible()
            await expect(card.get_by_role("link", name="View profile")).to_be_visible()
            await expect(card.get_by_text("following")).to_be_visible()
            await expect(card).not_to_contain_text("0.0 (0)")
            await expect(card.locator("img, span[class*=rounded-full]")).to_have_count(0)
            print("NO REPEAT OK")
            # the stand-in person has no join date, so a made-up year shows; the way out is the corner arrow, not a text link
            await expect(card).to_contain_text("2025")
            await expect(card).not_to_contain_text("View profile")
            cells = card.get_by_test_id("profile-preview-counts").locator("> div")
            await expect(cells).to_have_count(4)
            tops = await cells.evaluate_all("els => els.map(e => Math.round(e.getBoundingClientRect().top))")
            assert len(set(tops)) == 1, tops
            gap = await card.evaluate("c => Math.round(c.firstElementChild.getBoundingClientRect().top - c.getBoundingClientRect().top)")
            assert gap <= 18, gap  # the corner arrow is the first child
            print("ONE ROW OK", tops, gap)
            await pg.screenshot(path="/tmp/browser/hover/h.png")
            print("HOVER OK")
            print(await card.aria_snapshot())
        except Exception as e:
            print("FAIL", str(e)[:400])
            print((await pg.locator("body").aria_snapshot())[:1200])
        await pg.screenshot(path="/tmp/browser/hover/h.png")
        await b.close()
asyncio.run(main())
