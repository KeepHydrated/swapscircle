import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"; ID="77777771-7777-4777-8777-777777777777"; OWNER="55555551-5555-4555-8555-555555555555"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
detail={"id":ID,"name":"Guitar","imageUrl":None,"category":"Entertainment","condition":"Good","priceMin":50,"priceMax":100,"wants":["Books"],"liked":False,"mine":False,"likeCount":2,"description":"Line of text\n"*60,"imageUrls":[],"wantsConditions":[],"wantsPriceRanges":[],"wantsDescription":None,"subcategory":None,"webUrl":"https://swapscircle.com/item/1","myItemId":None,
  "owner":{"userId":OWNER,"name":"Itamar","avatarUrl":None,"rating":4.5,"reviewCount":2,"memberSince":2026,"tradesCompleted":1}}
profile={"name":"Itamar","avatarUrl":None,"bio":None,"memberSince":2026,"tradesCompleted":1,"rating":4.5,"reviewCount":2,"friendCount":0,"items":[]}
J=lambda r,d: r.fulfill(status=200,content_type="application/json",body=json.dumps(d))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844}); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        await pg.route("**/api/public/items/7777777*",lambda r: J(r,{"liked":False}) if r.request.url.split("?")[0].endswith("/like") else J(r,detail))
        await pg.route("**/api/public/users/55555551-**",lambda r: J(r,profile))
        await pg.goto(f"http://localhost:8081/item/{ID}")
        head=pg.get_by_role("heading",name="Guitar",exact=True).filter(visible=True)
        await expect(head).to_be_visible()
        owner=pg.get_by_test_id("item-owner").filter(visible=True)
        # a long listing scrolls up and down: the owner starts below the screen and the wheel brings it in
        await expect(owner).not_to_be_in_viewport()
        y0=(await head.bounding_box())["y"]
        await pg.mouse.move(195,600); await pg.mouse.wheel(0,400)
        await pg.wait_for_function(f"()=>document.querySelector('[data-testid=\"item-scroll\"]').scrollTop>=399")
        assert (await head.bounding_box())["y"]<=y0-399
        await owner.scroll_into_view_if_needed(); await expect(owner).to_be_in_viewport()
        # who listed it: name, rating, year and trades
        for t in ["Itamar","4.5 (2)","Since 2026 · 1 trade completed"]: await expect(owner.get_by_text(t,exact=True)).to_be_visible()
        # the picture is pinned to the top of the strip, level with the name, not centered against all three lines
        tops=await owner.evaluate("el => { const r=el.getBoundingClientRect(); const kids=[...el.children].map(k=>k.getBoundingClientRect().top - r.top); return kids.slice(0,2); }")
        assert abs(tops[0])<1 and abs(tops[1])<1, tops
        await pg.screenshot(path="/tmp/item-owner.png")
        # a tap opens their profile
        await owner.click(); await pg.wait_for_url(f"**/user/{OWNER}**")
        await expect(pg.get_by_text("Nothing up for trade").filter(visible=True)).to_be_visible()
        # the real backend answers with the owner field; profiles are for signed-in people, so a signed-out caller gets none
        items=(await (await ctx.request.get("http://localhost:8080/api/public/items")).json())["items"]
        real=await (await ctx.request.get(f"http://localhost:8080/api/public/items/{items[0]['id']}")).json()
        assert "owner" in real and real["owner"] is None, real.get("owner")
        print("OK",errs,real["owner"]); await b.close()
asyncio.run(main())
