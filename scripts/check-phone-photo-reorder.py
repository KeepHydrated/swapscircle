import asyncio, json, base64, time, os
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"; IID="44444444-4444-4444-8444-444444444444"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
PIC="https://picsum.photos/seed/a/300"
card={"id":IID,"name":"Old Lamp","imageUrl":PIC,"category":"Fashion","condition":"Good","priceMin":50,"priceMax":100,"wants":["Electronics"],"liked":False}
prof={"name":"nadia_h","username":"nadia_h","location":"78701","avatarUrl":None,"bio":None,"memberSince":2025,"tradesCompleted":2,"rating":None,"reviewCount":0,"items":[card]}
editable={"id":IID,"name":"Old Lamp","description":"Brass lamp","category":"Fashion","condition":"Good","priceRange":"$50-100","photoUrls":[PIC],"wantsCategories":["Electronics"],"wantsConditions":["Good","Fair"],"wantsPriceRanges":["$0-50"],"wantsDescription":"","subcategory":"","wantsSubcategories":{"Electronics":["TVs"]}}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844}); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); seen=[]; errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def opts(route):
            r=await ctx.request.get("http://localhost:8080/api/public/item-form-options"); await route.fulfill(status=r.status,content_type="application/json",body=await r.text())
        async def photos(route):
            n=len(json.loads(route.request.post_data)["photo"]); seen.append(("upload",n)); await J(route,{"url":f"https://x/item-images/{UID}/new{len(seen)}.jpg"})
        async def items(route):
            req=route.request
            if req.method=="OPTIONS": return await route.continue_()
            body=json.loads(req.post_data) if req.post_data else None; seen.append((req.method,body))
            if req.method=="GET": return await J(route,editable)
            if req.method=="POST" and body["name"]=="fail": return await J(route,{"error":"x"},500)
            await J(route,{**editable,**{k:v for k,v in body.items() if k in editable}})
        await pg.route("**/api/public/item-form-options*",opts)
        await pg.route("**/api/public/me/item-photos*",photos)
        await pg.route("**/api/public/me/items**",items)
        await pg.route("**/api/public/me/profile*",lambda r: J(r,prof))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        btn=lambda n,**k: pg.get_by_role("button",name=n,exact=True,**k).filter(visible=True)
        try:
            await pg.goto("http://localhost:8081/post")
            head=lambda t: expect(pg.get_by_role("heading",name=t,exact=True).filter(visible=True)).to_be_visible()
            nxt=btn("Next"); post=btn("Post item"); name=pg.get_by_label("Name",exact=True)
            # one question at a time
            await head("Add photos of your item"); await expect(name).to_have_count(0); await expect(btn("Back")).to_have_count(0)
            await pg.screenshot(path="empty.png")
            await nxt.click(); await expect(pg.get_by_text("Add at least one photo.")).to_be_visible()
            F=[f"/tmp/browser/multi/p{i}.jpg" for i in range(5)]
            async with pg.expect_file_chooser() as fc: await btn("Add a photo").click()
            await (await fc.value).set_files(F[:4])
            await expect(btn("Remove photo 4")).to_be_visible()
            src=lambda: pg.eval_on_selector_all("img", "els => els.map(e => e.src.slice(-24))")
            before=await src(); print("before", before)
            async def hold_drag(a, b):
                A=await pg.get_by_test_id(a).bounding_box(); B=await pg.get_by_test_id(b).bounding_box()
                await pg.mouse.move(A["x"]+30,A["y"]+60); await pg.mouse.down(); await asyncio.sleep(0.45)
                await pg.mouse.move(B["x"]+30,B["y"]+60,steps=12); await pg.screenshot(path="mid.png"); await pg.mouse.up()
            # first photo to third place
            await hold_drag("photo-1","photo-3")
            await pg.wait_for_function("b => JSON.stringify([...document.querySelectorAll('img')].map(e => e.src.slice(-24))) !== JSON.stringify(b)", arg=before)
            after=await src(); print("after", after)
            assert after==[before[1],before[2],before[0],before[3]], after
            # last photo (second row) to first place
            await hold_drag("photo-4","photo-1")
            await pg.wait_for_function("b => JSON.stringify([...document.querySelectorAll('img')].map(e => e.src.slice(-24))) !== JSON.stringify(b)", arg=after)
            last=await src(); assert last==[after[3],after[0],after[1],after[2]], last
            # a quick drag without holding moves nothing
            A=await pg.get_by_test_id("photo-1").bounding_box()
            await pg.mouse.move(A["x"]+30,A["y"]+60); await pg.mouse.down(); await pg.mouse.move(A["x"]+240,A["y"]+60,steps=6); await pg.mouse.up()
            assert await src()==last
            await btn("Remove photo 1").click(); await expect(btn("Remove photo 4")).to_have_count(0)
            await expect(pg).to_have_url("http://localhost:8081/post")
            await pg.screenshot(path="done.png"); print("OK", errs)
        except Exception as e:
            print(repr(e)[:1500]); print((await pg.locator("body").aria_snapshot())[:800])
        await b.close()
asyncio.run(main())
