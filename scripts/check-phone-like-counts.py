import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
it=lambda i,n,liked,count: {"id":f"7777777{i}-7777-4777-8777-777777777777","name":n,"imageUrl":None,"category":"Entertainment","condition":"Good","priceMin":50,"priceMax":100,"wants":[],"liked":liked,"mine":False,"likeCount":count}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844}); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        btn=lambda n: pg.get_by_role("button",name=n,exact=True).filter(visible=True)
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        await pg.route("**/api/public/item-categories*",lambda r: J(r,{"categories":[],"subcategories":{}}))
        await pg.route("**/api/public/items?*",lambda r: J(r,{"items":[it(1,"Guitar",False,2),it(2,"Camera",True,5),it(3,"Vase",False,0)],"nextOffset":None}))
        await pg.route("**/api/public/items/*/like",lambda r: J(r,{"liked":r.request.post_data_json["liked"]} if r.request.method!="GET" else {"liked":False}))
        await pg.goto("http://localhost:8081/")
        # every heart carries its count, zero included
        await expect(btn("Like Guitar, 2 likes").get_by_test_id("like-count")).to_have_text("2")
        await expect(btn("Unlike Camera, 5 likes").get_by_test_id("like-count")).to_have_text("5")
        await expect(btn("Like Vase, 0 likes").get_by_test_id("like-count")).to_have_text("0")
        await pg.screenshot(path="/tmp/like-counts.png",clip={"x":0,"y":0,"width":390,"height":520})
        # liking and unliking moves the number at once
        await btn("Like Guitar, 2 likes").click(); await expect(btn("Unlike Guitar, 3 likes").get_by_test_id("like-count")).to_have_text("3")
        await btn("Unlike Guitar, 3 likes").click(); await expect(btn("Like Guitar, 2 likes").get_by_test_id("like-count")).to_have_text("2")
        await btn("Unlike Camera, 5 likes").click(); await expect(btn("Like Camera, 4 likes").get_by_test_id("like-count")).to_have_text("4")
        # the listing's page shows the same number
        detail={**it(1,"Guitar",False,2),"description":"Six strings","imageUrls":[],"wantsConditions":[],"wantsPriceRanges":[],"wantsDescription":None,"subcategory":None,"webUrl":"https://swapscircle.com/item/1"}
        await pg.route("**/api/public/items/7777777*",lambda r: r.fallback() if r.request.url.endswith("/like") else J(r,detail))
        await pg.goto("http://localhost:8081/item/77777771-7777-4777-8777-777777777777")
        # the number sits beside the heart at the top, not in the details below
        await expect(pg.get_by_test_id("item-like-count")).to_have_count(0)
        top=lambda n: pg.get_by_role("button",name=n,exact=True).filter(visible=True)
        await expect(top("Like, 2 likes").get_by_test_id("header-count")).to_have_text("2")
        # the trade arrows sit left of the heart
        ab=await top("Suggest a trade").bounding_box(); hb=await top("Like, 2 likes").bounding_box()
        assert ab["x"]+ab["width"]<=hb["x"]+1 and abs(ab["y"]-hb["y"])<4, (ab,hb)
        await top("Like, 2 likes").click()
        await expect(top("Unlike, 3 likes").get_by_test_id("header-count")).to_have_text("3")
        await pg.screenshot(path="/tmp/item-top-likes.png",clip={"x":0,"y":0,"width":390,"height":480})
        await pg.route("**/api/public/items/*/owner-items*",lambda r: J(r,{"items":[]}))
        await pg.route("**/api/public/me/**",lambda r: J(r,{"items":[]}))
        await top("Suggest a trade").click(); await expect(pg).to_have_url("http://localhost:8081/trade/77777771-7777-4777-8777-777777777777?name=Guitar")
        # the real backend sends a count with every listing
        r=await ctx.request.get("http://localhost:8080/api/public/items"); items=(await r.json())["items"]
        assert all(isinstance(i["likeCount"],int) for i in items), items[:2]
        print("OK",errs,[i["likeCount"] for i in items[:8]]); await b.close()
asyncio.run(main())
