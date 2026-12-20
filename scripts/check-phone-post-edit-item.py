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
            async with pg.expect_file_chooser() as fc: await btn("Add a photo").click()
            await (await fc.value).set_files("/tmp/pic.jpg")
            await expect(btn("Remove photo 1")).to_be_visible()
            await nxt.click(); await head("What is it?")
            await nxt.click(); await expect(pg.get_by_text("Give your item a name.")).to_be_visible()
            await name.fill("fail"); await nxt.click(); await head("Tell people about it")
            await pg.get_by_label("Description",exact=True).fill("Rides well"); await nxt.click()
            await head("Which category fits best?"); await pg.screenshot(path="category.png")
            await nxt.click(); await expect(pg.get_by_text("Choose a category.")).to_be_visible()
            subs=pg.get_by_test_id("own-subcategories").filter(visible=True); await expect(subs).to_have_count(0)
            await btn("Home & Garden").click()  # its sub-categories open on the same page
            await expect(subs.get_by_text("Sub-category (optional)")).to_be_visible(); await btn("Furniture").click()
            await head("Which category fits best?"); await pg.screenshot(path="category2.png"); await nxt.click()
            await head("What condition is it in?"); await btn("Like New").click(); await head("What condition is it in?"); await nxt.click()
            await head("What's it worth?"); await btn("$100-250").click(); await head("What's it worth?"); await nxt.click()
            await head("What would you trade it for?")
            await nxt.click(); await expect(pg.get_by_text("Choose at least one category you'd trade it for.")).to_be_visible()
            kinds=pg.get_by_test_id("wanted-subcategories").filter(visible=True); await expect(kinds).to_have_count(0)
            await btn("Electronics").click(); await btn("Food").click()  # their sub-categories open on the same page
            await expect(kinds.get_by_text("Which kinds are you looking for?")).to_be_visible(); await pg.screenshot(path="kinds.png")
            await nxt.click(); await expect(pg.get_by_text("Choose at least one sub-category you're looking for.")).to_be_visible()
            await head("What would you trade it for?")
            await btn("Cameras").click(); await btn("Snacks").click(); await nxt.click()
            await head("What condition would you accept?"); await btn("New").click(); await btn("Good").click(); await nxt.click()
            await head("What value would you accept?"); await btn("$500+").click(); await nxt.click()
            await head("Anything specific you're hoping for?"); await pg.screenshot(path="last.png")
            await post.click(); await expect(pg.get_by_text("Your item wasn't saved.")).to_be_visible()
            for _ in range(8): await btn("Back").click()
            await head("What is it?"); await expect(name).to_have_value("fail")   # answers are kept
            await name.fill("Road bike")
            for _ in range(8): await nxt.click()
            await head("Anything specific you're hoping for?")
            await post.click()
            await expect(pg).to_have_url("http://localhost:8081/profile")
            ups=[s for s in seen if s[0]=="upload"]; posts=[s for s in seen if s[0]=="POST"]
            assert len(ups)==1, ups   # the retry did not upload the photo twice
            want={"name":"Road bike","description":"Rides well","category":"Home & Garden","condition":"Like New","priceRange":"$100-250","wantsCategories":["Electronics","Food"],"wantsConditions":["New","Good"],"wantsPriceRanges":["$500+"],"wantsDescription":"","subcategory":"Furniture","wantsSubcategories":{"Electronics":["Cameras"],"Food":["Snacks"]}}
            got=posts[-1][1]; assert {k:got[k] for k in want}==want, got
            assert len(got["photoUrls"])==1 and got["photoUrls"][0].startswith("https://x/item-images/"), got
            # the form is empty again for the next item
            await pg.goto("http://localhost:8081/post"); await head("Add photos of your item"); await expect(btn("Add a photo")).to_be_visible(); await expect(btn("Remove photo 1")).to_have_count(0)
            # edit from the profile
            await pg.goto("http://localhost:8081/profile")
            # Edit items opens its own page with one listing per row; the cards on the profile never turn into edit buttons
            await expect(btn("Edit profile")).to_be_visible(); await expect(btn("Edit Old Lamp")).to_have_count(0)
            await btn("Edit items").click(); await expect(pg).to_have_url("http://localhost:8081/edit-items")
            rows=pg.get_by_test_id("edit-item-row").filter(visible=True); await expect(rows.first).to_be_visible()
            boxes=[await rows.nth(i).bounding_box() for i in range(await rows.count())]
            assert all(b["width"]>300 for b in boxes) and all(boxes[i+1]["y"]>=boxes[i]["y"]+boxes[i]["height"]-1 for i in range(len(boxes)-1)), boxes
            await pg.screenshot(path="/tmp/edit-items.png",clip={"x":0,"y":0,"width":390,"height":560})
            # a tap on the row's photo or name does nothing; only its Edit button opens the form
            row=rows.filter(has_text="Old Lamp"); await row.get_by_text("Old Lamp",exact=True).click()
            await expect(pg).to_have_url("http://localhost:8081/edit-items")
            eb=await btn("Edit Old Lamp").bounding_box(); assert eb["height"]>=44 and eb["width"]>=44, eb
            await btn("Edit Old Lamp").click()
            await expect(pg).to_have_url(f"http://localhost:8081/edit-item/{IID}")
            await expect(pg.get_by_label("Name",exact=True).filter(visible=True)).to_have_value("Old Lamp")
            await expect(btn("Category: Fashion")).to_be_visible()
            await expect(btn("Condition: Good, Fair")).to_be_visible()
            await expect(btn("Value: $50-100")).to_be_visible()
            await expect(btn("Electronics sub-categories: TVs")).to_be_visible()
            await pg.screenshot(path="edit.png")
            await pg.get_by_label("Name",exact=True).filter(visible=True).fill("Brass Lamp")
            await btn("Save changes").click()
            # saving goes back to the list of items, ready for the next edit
            await expect(pg).to_have_url("http://localhost:8081/edit-items"); await expect(pg.get_by_test_id("edit-item-row").filter(visible=True).first).to_be_visible()
            put=[s for s in seen if s[0]=="PUT"][-1][1]
            assert put["name"]=="Brass Lamp" and put["category"]=="Fashion" and put["photoUrls"]==[PIC] and put["wantsPriceRanges"]==["$0-50"] and put["subcategory"]=="" and put["wantsSubcategories"]=={"Electronics":["TVs"]}, put
            assert not errs, errs
            print("OK")
        except Exception:
            await pg.screenshot(path="x.png"); print(seen[-4:]); print(errs); print((await pg.locator("body").aria_snapshot())[-2500:]); raise
        await b.close()
asyncio.run(main())
