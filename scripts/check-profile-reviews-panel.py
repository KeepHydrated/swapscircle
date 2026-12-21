"""Checks reviews on profiles: no Reviews tab on your own page or on other people's, and the rating beside the name opens them in a side panel."""
import asyncio, json, re, importlib.util
from playwright.async_api import async_playwright, expect

spec = importlib.util.spec_from_file_location("base", "/dev-server/scripts/check-admin-user-locations.py")
base = importlib.util.module_from_spec(spec); spec.loader.exec_module(base)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        ctx = await b.new_context(viewport={"width": 1280, "height": 1800})
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(base.session))})")
        await ctx.route(re.compile(r"supabase\.co/rest/v1/"), base.rest)
        await ctx.route(re.compile(r"supabase\.co/auth/v1/"), lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(base.user)))
        await ctx.route(re.compile(r"supabase\.co/(functions|storage|realtime)/"), lambda r: r.fulfill(status=200, content_type="application/json", body="{}"))
        pg = await ctx.new_page(); pg.on("pageerror", lambda e: print("PAGEERROR", str(e)[:300]))
        try:
            # your own page has no tab row; the following count opens the lists in a side panel
            await pg.goto("http://localhost:8080/profile")
            await expect(pg.get_by_role("button", name=re.compile("following"))).to_be_visible(timeout=15000)
            await expect(pg.get_by_role("tab")).to_have_count(0)
            await pg.get_by_role("button", name=re.compile("following")).click()
            await expect(pg.get_by_test_id("follow-list")).to_be_visible()
            await pg.keyboard.press("Escape")
            await expect(pg.get_by_test_id("follow-list")).to_have_count(0)
            await expect(pg.get_by_role("tab", name="Reviews")).to_have_count(0)
            await pg.get_by_test_id("profile-rating").click()
            await expect(pg.get_by_test_id("reviews-list")).to_be_visible()
            await expect(pg.get_by_role("heading", name=re.compile(r"^Reviews \(\d+\)$"))).to_be_visible()
            await pg.screenshot(path="/tmp/browser/own-reviews.png", clip={"x":0,"y":0,"width":1280,"height":700})
            # an old link to the Reviews tab opens the panel
            await pg.goto("http://localhost:8080/profile?tab=reviews")
            await expect(pg.get_by_test_id("reviews-list")).to_be_visible()
            # another person's page has no tab row at all
            await pg.goto(f"http://localhost:8080/u/{base.PID}")
            await expect(pg.get_by_test_id("profile-rating")).to_be_visible()
            await expect(pg.get_by_role("tab")).to_have_count(0)
            await pg.screenshot(path="/tmp/browser/other-no-tabs.png", clip={"x":0,"y":0,"width":1280,"height":700})
            print("OK")
        except Exception as e:
            print(str(e)[:1500]); print(pg.url); print((await pg.locator("body").aria_snapshot())[:2500])
        await b.close()
asyncio.run(main())
