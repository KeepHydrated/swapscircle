import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"; DID="55555555-5555-4555-8555-555555555555"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
prof={"name":"nadia_h","username":"nadia_h","location":"78701","avatarUrl":None,"bio":None,"memberSince":2025,"tradesCompleted":2,"rating":None,"reviewCount":0,"items":[]}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844}); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); seen=[]; errs=[]; store=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def opts(route):
            r=await ctx.request.get("http://localhost:8080/api/public/item-form-options"); await route.fulfill(status=r.status,content_type="application/json",body=await r.text())
        async def drafts(route):
            req=route.request
            if req.method=="OPTIONS": return await route.continue_()
            body=json.loads(req.post_data) if req.post_data else None; seen.append((req.method,req.url.split("/api/public/")[1].split("?")[0],body))
            if req.method=="GET": return await J(route,{"drafts":store,"max":5})
            if req.method=="DELETE": store.clear(); return await J(route,{"id":DID})
            if req.method=="POST" and body["name"]=="full": return await J(route,{"error":"You already have 5 drafts"},409)
            made=len([x for x in seen if x[0]=="POST" and x[2]["name"]!="full"])
            d={**{k:v for k,v in body.items() if k!="id"},"id":DID if req.method=="PUT" or made==1 else DID.replace("5","6"),"savedAt":"2026-12-19T10:00:00+00:00"}
            store.clear(); store.append(d); await J(route,d)
        async def items(route):
            req=route.request
            if req.method=="OPTIONS": return await route.continue_()
            body=json.loads(req.post_data); seen.append(("POSTITEM","me/items",body)); store.clear()
            await J(route,{**{k:v for k,v in body.items() if k!="draftId"},"id":DID})
        await pg.route("**/api/public/item-form-options*",opts)
        await pg.route("**/api/public/me/item-photos*",lambda r: J(r,{"url":f"https://picsum.photos/seed/d/300"}))
        await pg.route("**/api/public/me/drafts**",drafts)
        await pg.route("**/api/public/me/items**",items)
        await pg.route("**/api/public/me/profile*",lambda r: J(r,prof))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        btn=lambda n,**k: pg.get_by_role("button",name=n,exact=True,**k).filter(visible=True)
        head=lambda t: expect(pg.get_by_role("heading",name=t,exact=True).filter(visible=True)).to_be_visible()
        try:
            await pg.goto("http://localhost:8081/post")
            await head("Add photos of your item"); nxt=btn("Next"); name=pg.get_by_label("Name",exact=True)
            prompt=pg.get_by_test_id("leave-prompt").filter(visible=True); likes=pg.get_by_role("tab",name="Likes").filter(visible=True); posttab=btn("Add item")
            await expect(btn("Save draft")).to_have_count(0)
            # leaving an empty form asks nothing
            await pg.goto("http://localhost:8081/profile"); await posttab.click(); await head("Add photos of your item"); await pg.go_back(); await expect(pg).to_have_url("http://localhost:8081/profile"); await expect(prompt).to_have_count(0)
            await posttab.click(); await head("Add photos of your item")
            async with pg.expect_file_chooser() as fc: await btn("Add a photo").click()
            await (await fc.value).set_files(["/tmp/browser/drafts/p0.jpg"]); await expect(btn("Remove photo 1")).to_be_visible()
            await nxt.click(); await head("What is it?"); await name.fill("full")
            # leaving a started item asks; five drafts already is said in the question
            # the question comes up while still on the form; Keep editing stays there with the answers intact
            await pg.go_back(); await expect(prompt).to_be_visible(); await pg.screenshot(path="prompt.png")
            await head("What is it?"); await expect(pg).to_have_url("http://localhost:8081/post")
            await prompt.get_by_role("button",name="Keep editing",exact=True).click(); await expect(prompt).to_have_count(0)
            await head("What is it?"); await expect(name).to_have_value("full"); await expect(pg).to_have_url("http://localhost:8081/post")
            await pg.go_back(); await expect(prompt).to_be_visible(); await head("What is it?")
            await prompt.get_by_role("button",name="Save draft",exact=True).click()
            await expect(prompt.get_by_text("You already have 5 drafts. Post or delete one to save another.")).to_be_visible()
            # leave without saving: the form is empty again
            await prompt.get_by_role("button",name="Leave without saving",exact=True).click(); await expect(prompt).to_have_count(0)
            await expect(pg).to_have_url("http://localhost:8081/profile")
            await posttab.click(); await head("Add photos of your item"); await expect(btn("Remove photo 1")).to_have_count(0)
            assert not any(s[0]=="POST" and s[2]["name"]!="full" for s in seen), seen
            # save: the draft is kept and the form is empty again
            async with pg.expect_file_chooser() as fc: await btn("Add a photo").click()
            await (await fc.value).set_files(["/tmp/browser/drafts/p0.jpg"]); await expect(btn("Remove photo 1")).to_be_visible()
            await nxt.click(); await name.fill("Road bike")
            await pg.go_back(); await expect(prompt).to_be_visible(); await prompt.get_by_role("button",name="Save draft",exact=True).click()
            await expect(prompt).to_have_count(0); await expect(pg.get_by_text("Draft saved")).to_be_visible()
            await expect(pg).to_have_url("http://localhost:8081/profile")
            post=[s for s in seen if s[0]=="POST"][-1][2]
            assert post["name"]=="Road bike" and post["condition"] is None and len(post["photoUrls"])==1, post
            await posttab.click(); await head("Add photos of your item"); await expect(btn("Remove photo 1")).to_have_count(0)
            await expect(pg.get_by_role("button",name="Drafts",exact=False).filter(visible=True)).to_have_count(0)
            await pg.goto("http://localhost:8081/settings"); await btn("Drafts").click(); await expect(pg).to_have_url("http://localhost:8081/drafts"); await expect(prompt).to_have_count(0)
            await expect(pg.get_by_text("1 of 5 drafts")).to_be_visible()
            # continue the draft: unchanged, going back asks nothing
            await pg.get_by_test_id("draft-row").filter(visible=True).get_by_text("Road bike",exact=True).click(); await expect(pg).to_have_url("http://localhost:8081/drafts")  # only Edit opens a draft
            eb=await btn("Edit Road bike").bounding_box(); assert eb["height"]>=44 and eb["width"]>=44, eb
            await btn("Edit Road bike").click(); await expect(pg).to_have_url(f"http://localhost:8081/draft/{DID}")
            await expect(btn("Remove photo 1")).to_be_visible(); await pg.go_back(); await expect(pg).to_have_url("http://localhost:8081/drafts"); await expect(prompt).to_have_count(0)
            # changed, going back asks and saves the change to the same draft
            await btn("Edit Road bike").click(); await expect(btn("Remove photo 1")).to_be_visible(); await btn("Next").click()
            field=pg.get_by_label("Name",exact=True).filter(visible=True); await expect(field).to_have_value("Road bike"); await field.fill("Road bike 2")
            await pg.go_back(); await expect(prompt).to_be_visible(); await prompt.get_by_role("button",name="Save draft",exact=True).click()
            await expect(prompt).to_have_count(0)
            put=[s for s in seen if s[0]=="PUT"][-1]; assert put[1]==f"me/drafts/{DID}" and put[2]["name"]=="Road bike 2", put
            # the trash icon asks first: Cancel keeps the draft, Delete draft removes it
            await expect(pg).to_have_url("http://localhost:8081/drafts")
            await expect(btn("Edit Road bike 2")).to_be_visible()  # the list shows the new name without reopening
            ask=pg.get_by_test_id("delete-draft-prompt").filter(visible=True)
            await btn("Delete Road bike 2").click(); await expect(ask.get_by_text("Delete this draft?")).to_be_visible(); await pg.screenshot(path="/tmp/delete-draft.png")
            assert not [s for s in seen if s[0]=="DELETE"], seen
            await ask.get_by_role("button",name="Cancel",exact=True).click(); await expect(ask).to_have_count(0); await expect(btn("Edit Road bike 2")).to_be_visible()
            await btn("Delete Road bike 2").click(); await ask.get_by_role("button",name="Delete draft",exact=True).click()
            await expect(ask).to_have_count(0); await expect(btn("Edit Road bike 2")).to_have_count(0)
            assert [s for s in seen if s[0]=="DELETE"][-1][1]==f"me/drafts/{DID}", seen
            print("OK", errs)
        except Exception as e:
            print(str(e)[:1500]); print((await pg.locator("body").aria_snapshot())[:2500])
        await b.close()
asyncio.run(main())
