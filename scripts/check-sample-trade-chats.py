import asyncio, json, re
# The chat page lists eight made-up chats in previews, one per state of the bottom of the trade details panel.
src=open('/dev-server/scripts/check-admin-user-locations.py').read().split("async def main():")[0]
exec(src)
EXPECT=[["Reject","Accept"],["Cancel request"],["The other party accepted - Your response needed","Finalize"],["You accepted - Waiting for other party","Take it back"],
        ["Both parties accepted - Trade finalizing..."],["Trade Completed","Leave Review (5 days left)"],["Trade Completed"],["Trade Rejected"]]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        ctx = await b.new_context(viewport={"width": 1280, "height": 900})
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(session))})")
        writes=[]
        async def guarded(r):
            if r.request.method!="GET": writes.append(r.request.url+" "+(r.request.post_data or ""))
            await rest(r)
        await ctx.route(re.compile(r"supabase\.co/rest/v1/"), guarded)
        await ctx.route(re.compile(r"supabase\.co/auth/v1/"), lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(user)))
        await ctx.route(re.compile(r"supabase\.co/(functions|storage|realtime)/"), lambda r: r.fulfill(status=200, content_type="application/json", body="{}"))
        pg = await ctx.new_page(); pg.on("pageerror", lambda e: print("PAGEERROR", str(e)[:300]))
        await pg.goto("http://localhost:8080/messages")
        try:
            rows = pg.get_by_test_id("sample-chat-row")
            await expect(rows).to_have_count(8, timeout=15000)
            bottom = pg.get_by_test_id("trade-bottom")
            async def see(t): await expect(bottom.get_by_text(t, exact=True)).to_be_visible()
            async def press(name): await bottom.get_by_role("button", name=name, exact=True).click()
            # Every sample opens in its own state.
            for i, texts in enumerate(EXPECT):
                await rows.nth(i).click()
                for t in texts: await see(t)
            # The buttons work on screen only: accept, take it back, then reject.
            ask = pg.get_by_test_id("trade-confirm")
            await rows.nth(0).click(); await press("Accept"); await expect(ask).to_contain_text("Accept this trade?")
            await ask.get_by_role("button", name="Not yet", exact=True).click(); await expect(ask).to_have_count(0); await see("Accept")
            await press("Accept"); await ask.get_by_role("button", name="Yes, accept", exact=True).click(); await see("You accepted - Waiting for other party")
            await expect(rows.nth(0)).to_contain_text("You accepted, waiting on them")
            await press("Take it back"); await expect(ask).to_contain_text("Take back your acceptance?")
            await ask.get_by_role("button", name="Stay accepted", exact=True).click(); await expect(ask).to_have_count(0); await see("You accepted - Waiting for other party")
            await press("Take it back"); await ask.get_by_role("button", name="Yes, take it back", exact=True).click(); await see("Accept")
            # Rejecting asks first; "Keep trade" changes nothing.
            ask = pg.get_by_test_id("trade-confirm")
            await press("Reject"); await expect(ask).to_contain_text("Reject this trade?")
            await ask.get_by_role("button", name="Keep trade", exact=True).click(); await expect(ask).to_have_count(0); await see("Accept")
            await press("Reject"); await ask.get_by_role("button", name="Yes, reject", exact=True).click(); await see("Trade Rejected")
            await expect(rows.nth(0)).to_contain_text("Rejected")
            # Cancelling a sent request asks first.
            await rows.nth(1).click(); await press("Cancel request")
            await pg.get_by_role("dialog").get_by_role("button", name="Yes, cancel").click(); await see("Trade Rejected")
            # The second acceptance finalizes, then completes.
            await rows.nth(2).click(); await press("Finalize"); await expect(ask).to_contain_text("Finalize this trade?")
            await pg.screenshot(path="confirm.png")
            await ask.get_by_role("button", name="Yes, finalize", exact=True).click(); await see("Both parties accepted - Trade finalizing..."); await see("Trade Completed")
            # A change made in one sample stays when you come back to it.
            await rows.nth(0).click(); await see("Trade Rejected")
            await pg.screenshot(path="shot.png")
            w=[u for u in writes if "sample" in u]; assert not w, w  # nothing about a sample chat is ever saved
            print("SAMPLE CHATS OK")
        except Exception as e:
            print("FAIL", str(e)[:700])
            print((await pg.locator("body").aria_snapshot())[:2500])
        await b.close()
asyncio.run(main())
