import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
item=lambda i,n: {"id":f"7777777{i}-7777-4777-8777-777777777777","name":n,"imageUrl":None}
trade=lambda i,who,mine,theirs: {"id":f"66666666-6666-4666-8666-66666666666{i}","otherName":who,"otherAvatarUrl":"https://picsum.photos/seed/av/100","completedAt":"2026-12-10T18:00:00.000Z","theirItems":[item(1,"Guitar")],"myItems":[item(2,"Old Lamp")],"myReview":mine,"theirReview":theirs}
trades={"trades":[trade(1,"Itamar",{"rating":5,"comment":"Great trade"},{"rating":4,"comment":"Fast and friendly"}),trade(2,"umba",None,None)]}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844},timezone_id="America/Chicago")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        txt=lambda t: pg.get_by_text(t,exact=True).filter(visible=True)
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        await pg.route("**/api/public/me/trades*",lambda r: J(r,trades))
        await pg.goto("http://localhost:8081/settings")
        await pg.get_by_role("button",name="Trade history").filter(visible=True).click()
        await expect(pg.get_by_test_id("completed-trade").filter(visible=True)).to_have_count(2)
        await expect(txt("Trade with Itamar")).to_have_count(0); await expect(pg.get_by_test_id("trade-date").filter(visible=True).first).to_be_visible()
        await expect(txt("Dec 10, 2026")).to_have_count(2)
        # the Trades tab shows only the items; reviews live on their own tab
        await expect(txt("Guitar")).to_have_count(2); await expect(txt("Great trade")).to_have_count(0); await expect(txt("Your review")).to_have_count(0)
        first=pg.get_by_test_id("completed-trade").filter(visible=True).first
        ys=[(await first.get_by_text(t,exact=True).first.bounding_box())["y"] for t in ["You got","You gave","Open chat"]]
        assert ys==sorted(ys) and len(set(ys))==3, ys
        await pg.screenshot(path="/tmp/trade-history-trades.png")
        await txt("Reviews").click()
        await expect(pg.get_by_test_id("trade-reviews").filter(visible=True)).to_have_count(2)
        await expect(pg.get_by_test_id("completed-trade").filter(visible=True)).to_have_count(0)
        await expect(txt("Great trade")).to_be_visible(); await expect(txt("Fast and friendly")).to_be_visible()
        await expect(txt("Your review")).to_have_count(2); await expect(txt("umba's review")).to_be_visible()
        await expect(pg.get_by_test_id("no-review").filter(visible=True)).to_have_count(2)
        await expect(txt("Guitar for Old Lamp")).to_have_count(2); await expect(txt("Open chat")).to_have_count(0)
        await pg.screenshot(path="/tmp/trade-history.png")
        r=await ctx.request.get("http://localhost:8080/api/public/me/trades"); assert r.status==401, r.status
        print("OK",errs); await b.close()
asyncio.run(main())
