import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"; MINE="44444444-4444-4444-8444-444444444444"; CONV="66666666-6666-4666-8666-666666666666"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
PIC="https://picsum.photos/seed/a/300"
card={"id":MINE,"name":"Old Lamp","imageUrl":PIC,"category":"Fashion","condition":"Good","priceMin":50,"priceMax":100,"wants":[],"liked":False,"mine":True}
prof={"name":"nadia_h","username":"nadia_h","location":"78701","avatarUrl":None,"bio":None,"memberSince":2025,"tradesCompleted":2,"rating":None,"reviewCount":0,"items":[card]}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844}); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        real=(await (await ctx.request.get("http://localhost:8080/api/public/items")).json())["items"]
        it=real[0]; ID=it["id"]; NAME=it["name"]
        detail=await (await ctx.request.get(f"http://localhost:8080/api/public/items/{ID}")).json()
        assert detail["myItemId"] is None, detail  # signed out, nothing is a match
        match={"on":False}
        shown=lambda: {**detail,"myItemId":MINE if match["on"] else None}
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]; sent={}
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        await pg.route("**/api/public/me/profile*",lambda r: J(r,prof))
        await pg.route("**/api/public/me/likes*",lambda r: J(r,{"items":[]}))
        await pg.route("**/api/public/items?*",lambda r: J(r,{"items":real[:6],"nextOffset":None}))
        await pg.route("**/api/public/items",lambda r: J(r,{"items":real[:6],"nextOffset":None}))
        await pg.route(f"**/api/public/items/{ID}?*",lambda r: J(r,shown()))
        await pg.route(f"**/api/public/items/{ID}",lambda r: J(r,shown()))
        await pg.route("**/api/public/items/*/like*",lambda r: J(r,{"liked":False}))
        async def trade(r): sent["trade"]=r.request.post_data_json; await J(r,{"conversationId":CONV,"otherName":"itamar"})
        await pg.route("**/api/public/items/*/trade",trade)
        DESK="77777777-7777-4777-8777-777777777777"
        await pg.route("**/api/public/items/*/owner-items*",lambda r: J(r,{"items":[{"id":ID,"name":NAME,"imageUrl":PIC},{"id":DESK,"name":"Their Desk","imageUrl":PIC}]}))
        async def report(r): sent["report"]=r.request.post_data_json; await J(r,{"reported":True})
        await pg.route("**/api/public/items/*/report",report)
        async def hide(r):
            if r.request.method=="POST": sent["hide"]=r.request.post_data_json; await J(r,{"id":CONV,"itemId":ID})
            else: await J(r,{"items":[]})
        await pg.route("**/api/public/me/hidden-items",hide)
        await pg.route("**/api/public/conversations/**",lambda r: J(r,{"messages":[]}))
        btn=lambda n: pg.get_by_role("button",name=n,exact=True).filter(visible=True)
        mi=lambda n: pg.get_by_role("menuitem",name=n,exact=True)
        await pg.goto("http://localhost:8081/")
        await pg.get_by_text(NAME,exact=True).filter(visible=True).first.click()
        await expect(btn("More")).to_be_visible()
        await expect(btn("Share")).to_have_count(0)
        await btn("More").click()
        # a listing that is no match has no "Trade for another item"
        for n in ["Share link","Don't show this item again","Report item"]:
            await expect(mi(n)).to_be_visible()
        await expect(mi("Trade for another item")).to_have_count(0)
        await pg.screenshot(path="menu-no-match.png")
        await expect(btn("Suggest a trade")).to_be_visible(); await expect(btn("Trade")).to_have_count(0)
        # a match has it
        match["on"]=True; await pg.keyboard.press("Escape"); await pg.reload()
        # a match shows the check instead of the arrows: it offers the matching item straight away and opens the chat
        await expect(btn("Suggest a trade")).to_have_count(0)
        await btn("Trade").click()
        import re; await expect(pg).to_have_url(re.compile(f"/chat/{CONV}"))
        assert sent["trade"]=={"offeredItemIds":[MINE]}, sent
        await pg.go_back()
        await btn("More").click()
        for n in ["Trade for another item","Share link","Don't show this item again","Report item"]:
            await expect(mi(n)).to_be_visible()
        await pg.screenshot(path="menu.png")
        # trade
        await mi("Trade for another item").click()
        await expect(pg.get_by_text("What would you offer")).to_have_count(0)
        # your items come first; their items have the listing you came from already picked, and more can be added
        tab=lambda n: pg.get_by_role("tab",name=n,exact=True).filter(visible=True)
        box=lambda n: pg.get_by_role("checkbox",name=n,exact=True).filter(visible=True)
        # the first visit walks through three illustrated steps, then never again on this phone
        intro=pg.get_by_test_id("trade-intro").filter(visible=True)
        for n,title in enumerate(["Pick what you'll give","Choose what you want","Send your offer"]):
            await expect(intro.get_by_text(f"Step {n+1} of 3",exact=True)).to_be_visible(); await expect(intro.get_by_role("heading",name=title,exact=True)).to_be_visible()
            await pg.screenshot(path=f"/tmp/trade-intro-{n+1}.png")
            await intro.get_by_role("button",name="Next" if n<2 else "Start trading",exact=True).click()
        await expect(intro).to_have_count(0)
        assert await pg.evaluate("localStorage.getItem('trade-intro-seen')")=="1"
        await pg.reload(); await expect(box("Old Lamp")).to_be_visible(); await expect(intro).to_have_count(0)
        await expect(box("Old Lamp")).to_be_visible(); await expect(btn("Pick an item to offer")).to_be_disabled()
        await pg.screenshot(path="trade-first.png")
        await tab("Their items (1)").click(); await expect(box("Old Lamp")).to_have_count(0)
        await expect(box(NAME).get_by_test_id("picked")).to_have_count(1); await expect(box("Their Desk").get_by_test_id("picked")).to_have_count(0)
        await box("Their Desk").click(); await expect(tab("Their items (2)")).to_be_visible()
        await pg.screenshot(path="trade-theirs.png")
        await btn("Next: your items").click()
        await expect(tab("Your items (0)")).to_be_visible(); await expect(box("Old Lamp")).to_be_visible(); await expect(box("Their Desk")).to_have_count(0)
        await expect(btn("Pick an item to offer")).to_be_disabled()
        await box("Old Lamp").click()
        await pg.screenshot(path="trade.png")
        # with none of theirs picked, nothing can be sent
        await tab("Their items (2)").click(); await box(NAME).click(); await box("Their Desk").click()
        await expect(btn("Pick an item you want")).to_be_disabled()
        await box(NAME).click(); await box("Their Desk").click()
        await btn("Suggest trade").click()
        import re; await expect(pg).to_have_url(re.compile(f"/chat/{CONV}"))
        assert sent["trade"]=={"offeredItemIds":[MINE],"wantedItemIds":[DESK]}, sent
        await pg.go_back()
        # report
        await btn("More").click(); await mi("Report item").click()
        await btn("Send report").click()
        await expect(pg.get_by_text("Choose a reason for the report.")).to_be_visible()
        await btn("Spam").click(); await pg.get_by_label("Description").fill("Fake listing")
        await pg.screenshot(path="report.png")
        await btn("Send report").click()
        await expect(pg.get_by_text("Report sent")).to_be_visible()
        assert sent["report"]=={"reason":"spam","details":"Fake listing"}, sent
        await btn("Done").click()
        # hide
        await btn("More").click(); await mi("Don't show this item again").click()
        await expect(pg.get_by_text("Item hidden")).to_be_visible()
        await expect(pg.get_by_text(NAME,exact=True).filter(visible=True)).to_have_count(0)
        assert sent["hide"]=={"itemId":ID}, sent
        await pg.screenshot(path="hidden.png")
        print("OK",errs)
        await b.close()
asyncio.run(main())
