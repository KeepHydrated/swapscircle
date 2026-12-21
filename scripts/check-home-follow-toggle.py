"""Checks People to Follow on the home page: Follow saves a follow at once and Following unfollows again."""
import asyncio, json, re, importlib.util
from playwright.async_api import async_playwright, expect

spec = importlib.util.spec_from_file_location("base", "/dev-server/scripts/check-admin-user-locations.py")
base = importlib.util.module_from_spec(spec); spec.loader.exec_module(base)
calls = []

async def rest(route):
    req = route.request
    if "/profile_follows" in req.url and req.method in ("POST", "DELETE"):
        calls.append(req.method)
        return await route.fulfill(status=201 if req.method == "POST" else 204, content_type="application/json", body="[]")
    await base.rest(route)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        ctx = await b.new_context(viewport={"width": 1280, "height": 1800})
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(base.session))})")
        await ctx.route(re.compile(r"supabase\.co/rest/v1/"), rest)
        await ctx.route(re.compile(r"supabase\.co/auth/v1/"), lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(base.user)))
        await ctx.route(re.compile(r"supabase\.co/(functions|storage|realtime)/"), lambda r: r.fulfill(status=200, content_type="application/json", body="{}"))
        pg = await ctx.new_page(); pg.on("pageerror", lambda e: print("PAGEERROR", str(e)[:300]))
        try:
            await pg.goto("http://localhost:8080/")
            btn = pg.get_by_test_id("recommended-follow").first
            await expect(btn).to_have_text("Follow")
            await btn.click()
            await expect(btn).to_have_text("Following")
            await btn.click()
            await expect(btn).to_have_text("Follow")
            for _ in range(50):
                if calls == ["POST", "DELETE"]: break
                await asyncio.sleep(0.1)
            assert calls == ["POST", "DELETE"], calls
            await btn.scroll_into_view_if_needed()
            await pg.screenshot(path="/tmp/browser/rf/home.png")
            # hovering a person shows the same small profile preview as the chat header
            await btn.locator("xpath=preceding::h3[1]").hover()
            card = pg.get_by_test_id("profile-preview")
            await expect(card).to_be_visible()
            await expect(card.get_by_test_id("profile-preview-counts")).to_be_visible()
            await expect(card.get_by_test_id("profile-preview-rating")).to_have_text("0.0 (0)")
            await expect(card.get_by_role("link", name="View profile")).to_be_visible()
            await pg.screenshot(path="/tmp/browser/homehover/h.png")
            print("HOME HOVER OK")
            # opening a person from here goes straight to the short address; the long one never reaches the address bar
            await pg.evaluate("""() => { window.__seen = []; for (const k of ['pushState', 'replaceState']) { const f = history[k].bind(history); history[k] = (...a) => { window.__seen.push(String(a[2])); return f(...a); }; } }""")
            await btn.locator("xpath=preceding::h3[1]").click()
            await expect(pg).to_have_url(re.compile(r"/u/[^/]+$"))
            seen = await pg.evaluate("() => window.__seen")
            print("ADDRESSES", seen)
            assert seen and not any("other-person-profile" in u for u in seen), seen
            print("OK")
        except Exception as e:
            print(str(e)[:600]); print((await pg.locator("body").aria_snapshot())[:1500]); raise SystemExit(1)
        finally:
            await b.close()
asyncio.run(main())
