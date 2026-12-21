import asyncio, json, re
src=open('/dev-server/scripts/check-admin-user-locations.py').read().split("async def main():")[0]
exec(src)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        ctx = await b.new_context(viewport={"width": 1280, "height": 900})
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(session))})")
        await ctx.route(re.compile(r"supabase\.co/rest/v1/"), rest)
        await ctx.route(re.compile(r"supabase\.co/auth/v1/"), lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(user)))
        await ctx.route(re.compile(r"supabase\.co/(functions|storage|realtime)/"), lambda r: r.fulfill(status=200, content_type="application/json", body="{}"))
        pg = await ctx.new_page(); pg.on("pageerror", lambda e: print("PAGEERROR", str(e)[:400]))
        try:
            await pg.goto("http://localhost:8080/other-person-profile?userId=sample-user-1")
            btn = pg.get_by_role("button", name=re.compile(r"\d+ followers?$"))
            await expect(btn).to_be_visible(timeout=20000)
            label = await btn.inner_text(); n = int(label.split()[0])
            await btn.click()
            rows = pg.get_by_test_id("follow-row")
            await expect(rows).to_have_count(n)
            await expect(rows.first).to_contain_text("Sample")
            print("SAMPLE FOLLOWERS OK", label)
            # a real profile still loads its real (here empty) list
            await pg.goto(f"http://localhost:8080/other-person-profile?userId={PID}")
            btn = pg.get_by_role("button", name=re.compile(r"\d+ followers?$"))
            await expect(btn).to_be_visible(timeout=20000)
            await btn.click()
            await expect(pg.get_by_test_id("follow-list")).to_contain_text("No followers yet.")
            await expect(pg.get_by_test_id("follow-row")).to_have_count(0)
            print("REAL OK")
        except Exception as e:
            print("FAIL", str(e)[:500]); print((await pg.locator("body").aria_snapshot())[:1200])
        await pg.screenshot(path="/tmp/browser/sf/s.png")
        await b.close()
asyncio.run(main())
