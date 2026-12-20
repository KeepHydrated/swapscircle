import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"; CID="66666666-6666-4666-8666-666666666661"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
item=lambda i,n: {"id":f"7777777{i}-7777-4777-8777-777777777777","name":n,"imageUrl":f"https://picsum.photos/seed/{i}/200"}
UID="55555551-5555-4555-8555-555555555555"
details={"id":CID,"otherName":"Itamar","otherUserId":UID,"otherAvatarUrl":"https://picsum.photos/seed/9/100","status":"pending","theirItems":[item(1,"Guitar")],"myItems":[item(2,"Old Lamp"),item(3,"Desk Chair")]}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844}); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        btn=lambda n: pg.get_by_role("button",name=n,exact=True).filter(visible=True)
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        await pg.route(f"**/api/public/conversations/{CID}/messages*",lambda r: J(r,{"messages":[{"id":"88888888-8888-4888-8888-888888888888","text":"Hello there","imageUrls":[],"mine":False,"sentAt":None}]}))
        await pg.route(f"**/api/public/conversations/{CID}?*",lambda r: J(r,details))
        await pg.goto(f"http://localhost:8081/chat/{CID}?name=Itamar")
        await expect(pg.get_by_text("Hello there").filter(visible=True)).to_be_visible()
        # the heading shows the person's picture beside their name
        who=pg.get_by_test_id("chat-person").filter(visible=True)
        await expect(who.get_by_text("Itamar",exact=True)).to_be_visible(); await expect(who.get_by_role("img",name="Itamar")).to_be_visible()
        await pg.screenshot(path="/tmp/chat-person.png",clip={"x":0,"y":0,"width":390,"height":120})
        # tapping the heading opens their profile, and Back returns to the chat
        await pg.route(f"**/api/public/users/{UID}*",lambda r: J(r,{"name":"Itamar","avatarUrl":None,"bio":"Trades bikes","memberSince":2026,"tradesCompleted":1,"rating":None,"reviewCount":0,"friendCount":0,"items":[]}))
        await who.click()
        await expect(pg.get_by_text("Trades bikes").filter(visible=True)).to_be_visible(); await expect(pg.get_by_text("Back to",exact=False).filter(visible=True)).to_have_count(0)
        await pg.go_back()
        await expect(pg.get_by_text("Hello there").filter(visible=True)).to_be_visible()
        who=pg.get_by_test_id("chat-person").filter(visible=True)
        # the details button shows their item with yours on its corner, and is a full-size pill
        tb=pg.get_by_test_id("trade-details-button").filter(visible=True)
        await expect(tb.get_by_test_id("trade-button-their-photo")).to_be_visible(); await expect(tb.get_by_test_id("trade-button-my-photo")).to_be_visible()
        bb=await tb.bounding_box(); assert bb["height"]>=44 and bb["width"]>=60 and bb["x"]+bb["width"]<=390, bb
        await pg.screenshot(path="/tmp/trade-button.png",clip={"x":0,"y":0,"width":390,"height":120})
        await btn("Trade details").click()
        await expect(pg.get_by_text("Itamar's items").filter(visible=True)).to_be_visible()
        for n in ["Guitar","Old Lamp","Desk Chair"]: await expect(btn(n)).to_be_visible()
        # the chat and its message box give way to the details
        await expect(pg.get_by_text("Hello there").filter(visible=True)).to_have_count(0)
        await expect(btn("Send")).to_have_count(0)
        await pg.screenshot(path="/tmp/trade-details.png",clip={"x":0,"y":0,"width":390,"height":520})
        await btn("Back to chat").click()
        await expect(pg.get_by_text("Hello there").filter(visible=True)).to_be_visible(); await expect(btn("Send")).to_be_visible()
        # a pending trade has no link; a finished one links to the trade history at the far right
        await expect(pg.get_by_test_id("trade-history-link")).to_have_count(0)
        details["status"]="completed"
        await pg.route("**/api/public/me/trades*",lambda r: J(r,{"trades":[]}))
        await btn("Trade details").click()
        link=pg.get_by_test_id("trade-history-link").filter(visible=True)
        await expect(link).to_be_visible()
        box=await link.bounding_box(); lab=await pg.get_by_text("Trade completed",exact=True).filter(visible=True).bounding_box()
        assert box["x"]+box["width"]>=370 and box["height"]>=44 and abs((box["y"]+box["height"]/2)-(lab["y"]+lab["height"]/2))<2, (box,lab)
        await pg.screenshot(path="/tmp/trade-details-done.png",clip={"x":0,"y":0,"width":390,"height":300})
        await link.click()
        await pg.wait_for_url("**/trade-history")
        # the real route refuses a caller who isn't signed in
        r=await ctx.request.get(f"http://localhost:8080/api/public/conversations/{CID}?input="+json.dumps({"id":CID}))
        assert r.status==401, r.status
        print("OK",errs); await b.close()
asyncio.run(main())
