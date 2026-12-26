import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"; ID="55555555-5555-4555-8555-555555555555"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
PIC="https://picsum.photos/seed/a/300"
def card(i): return {"id":f"44444444-4444-4444-8444-4444444444{i:02d}","name":f"Mine {i}","imageUrl":PIC,"category":"Fashion","condition":"Good" if i else None,"priceMin":50 if i else None,"priceMax":100 if i else None,"wants":[],"liked":False,"mine":True,"likeCount":0}
prof={"name":"nadia_h","username":"nadia_h","location":"78701","avatarUrl":None,"bio":None,"memberSince":2025,"tradesCompleted":2,"rating":None,"reviewCount":0,"friendCount":0,"friendRequestCount":0,"followerCount":0,"followingCount":0,"items":[card(i) for i in range(9)]}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844})
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))}); localStorage.setItem('trade-intro-seen','1')")
        pg=await ctx.new_page(); pg.on("pageerror",lambda e: print("PAGEERROR",str(e)[:300]))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        await pg.route("**/api/public/me/profile*",lambda r: J(r,prof))
        await pg.route("**/api/public/items/*/owner-items*",lambda r: J(r,{"items":[{"id":ID,"name":"Their Guitar","imageUrl":PIC,"condition":"Like New","priceMin":250,"priceMax":500},{"id":"77777777-7777-4777-8777-777777777777","name":"Their Desk","imageUrl":PIC}]}))
        await pg.goto(f"http://localhost:8081/trade/{ID}")
        try:
            got=pg.get_by_role("button",name="Got it")
            tabs=pg.get_by_test_id("trade-sides").filter(visible=True)
            await expect(tabs).to_be_visible()
            if await got.count(): await got.first.click()
            await expect(pg.get_by_text("$50–100 · Good",exact=True).first).to_be_visible()
            await pg.get_by_role("checkbox",name="Mine 1",exact=True).click()
            await pg.get_by_role("checkbox",name="Mine 2",exact=True).click()
            await expect(pg.get_by_test_id("chosen")).to_have_count(2)
            y0=(await tabs.bounding_box())["y"]
            await pg.get_by_role("checkbox",name="Mine 8",exact=True).scroll_into_view_if_needed()
            await pg.mouse.move(195,400); await pg.mouse.wheel(0,900)
            await expect(pg.get_by_role("checkbox",name="Mine 8",exact=True)).to_be_in_viewport()
            y1=(await tabs.bounding_box())["y"]; print("tabs y",y0,y1)
            assert abs(y0-y1)<2 and await tabs.is_visible()
            await pg.screenshot(path="scrolled.png")
            await pg.get_by_role("button",name="Remove Mine 1",exact=True).click()
            await expect(pg.get_by_test_id("chosen")).to_have_count(1)
            await pg.get_by_role("tab",name="Their items (1)").click()
            await expect(pg.get_by_text("$250–500 · Like New",exact=True)).to_be_visible()
            await expect(pg.get_by_test_id("chosen")).to_have_count(1)
            await pg.screenshot(path="theirs.png"); print("OK")
        except Exception as e:
            print("FAIL",str(e)[:600]); print((await pg.locator("body").aria_snapshot())[:2000])
        await b.close()
asyncio.run(main())
