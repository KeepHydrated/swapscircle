import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
item=lambda i,n: {"id":f"7777777{i}-7777-4777-8777-777777777777","name":n,"imageUrl":None}
trade=lambda i,who,mine,theirs: {"id":f"66666666-6666-4666-8666-66666666666{i}","otherUserId":f"5555555{i}-5555-4555-8555-555555555555","otherName":who,"otherAvatarUrl":"https://picsum.photos/seed/av/100","completedAt":"2026-12-10T18:00:00.000Z","theirItems":[item(1,"Guitar")],"myItems":[item(2,"Old Lamp")],"myReview":mine,"theirReview":theirs}
trades={"trades":[trade(1,"Itamar",{"rating":5,"comment":"Great trade"},{"rating":4,"comment":"Fast and friendly"}),trade(2,"umba",None,None)]}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844},timezone_id="America/Chicago"); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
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
        # the person's name sits beside their picture, and tapping it opens their profile
        await expect(pg.get_by_test_id("trade-person").filter(visible=True)).to_have_text(["Itamar","umba","Maya R","Jordan P","Sofia L","Devon K"])
        card={"id":"88888888-8888-4888-8888-888888888888","name":"Her Bike","imageUrl":None,"category":"Sports & Outdoors","condition":"Good","priceMin":None,"priceMax":None,"wants":[],"liked":False,"mine":False,"likeCount":3}
        await pg.route("**/api/public/users/55555551-**",lambda r: J(r,{"name":"Itamar","avatarUrl":None,"bio":"Trades bikes","memberSince":2026,"tradesCompleted":1,"rating":4.5,"reviewCount":2,"friendCount":2,"followerCount":2,"followingCount":1,"following":False,"items":[card]}) if "/followers" not in r.request.url else J(r,{"people":[{"userId":"66666666-6666-4666-8666-666666666661","name":"Aneesha D","avatarUrl":None},{"userId":"66666666-6666-4666-8666-666666666662","name":"Zed","avatarUrl":None}]}))
        await pg.get_by_role("button",name="Itamar's profile",exact=True).filter(visible=True).click()
        await pg.wait_for_url("**/user/55555551-5555-4555-8555-555555555555*")
        await expect(txt("Trades bikes")).to_be_visible(); await expect(txt("4.5 (2)")).to_be_visible(); await expect(txt("Since 2026 · 1 trade")).to_be_visible()
        await expect(txt("Her Bike")).to_be_visible()
        await expect(pg.get_by_text("Back to",exact=False).filter(visible=True)).to_have_count(0)  # the back arrow carries no text
        await pg.screenshot(path="/tmp/user-profile.png")
        # their follower count opens their followers, and a follower opens that person's profile
        await pg.route("**/api/public/users/66666666-*",lambda r: J(r,{"name":"Aneesha D","avatarUrl":None,"bio":None,"memberSince":2025,"tradesCompleted":0,"rating":None,"reviewCount":0,"friendCount":1,"followerCount":1,"followingCount":0,"following":False,"items":[]}))
        await pg.get_by_role("button",name="2 followers",exact=True).filter(visible=True).click()
        await expect(pg.get_by_test_id("follow-row").filter(visible=True)).to_have_count(6)
        await pg.screenshot(path="/tmp/their-friends.png",clip={"x":0,"y":0,"width":390,"height":300})
        await pg.get_by_role("button",name="Aneesha D's profile",exact=True).filter(visible=True).click()
        await expect(pg.get_by_role("button",name="1 follower",exact=True).filter(visible=True)).to_be_visible()
        await pg.go_back()
        await expect(pg.get_by_role("button",name="2 followers",exact=True).filter(visible=True)).to_be_visible()
        await pg.screenshot(path="/tmp/their-profile.png",clip={"x":0,"y":0,"width":390,"height":300})
        await pg.go_back(); await expect(pg.get_by_test_id("completed-trade").filter(visible=True)).to_have_count(2)
        # each row is a preview with Trades, Reviews and Go to chat on one line; details open in a sheet
        first=pg.get_by_test_id("completed-trade").filter(visible=True).first
        await expect(first.get_by_test_id("trade-preview")).to_have_count(1)
        await expect(txt("Guitar for Old Lamp")).to_have_count(0); await expect(pg.get_by_text("items traded")).to_have_count(0); await expect(pg.get_by_test_id("trade-count-mine").first).to_have_text("1"); await expect(pg.get_by_test_id("trade-count-theirs").first).to_have_text("1"); await pg.screenshot(path="/tmp/trade-preview.png"); 
        # the three actions sit on a row of their own, under the photos
        pb=await pg.get_by_test_id("trade-preview").first.bounding_box(); cb=await pg.get_by_role("button",name="Go to chat",exact=True).first.bounding_box(); tb=await pg.get_by_role("button",name="Trade",exact=True).first.bounding_box()
        assert tb["y"]>=pb["y"]+56 and abs(tb["x"]-pb["x"])<2, (pb,tb,cb)
        assert cb["x"]+cb["width"]<=371, cb
        await expect(txt("Great trade")).to_have_count(0)
        btn=lambda n: first.get_by_role("button",name=n,exact=True)
        ys={round((await btn(n).bounding_box())["y"]) for n in ["Trade","Review","Go to chat"]}
        assert len(ys)==1, ys
        await expect(first.get_by_test_id("chat-arrow")).to_have_count(1)
        # the preview adds labelled sample trades after the real ones; they open panels but no profile or chat
        samples=pg.get_by_test_id("sample-trade").filter(visible=True)
        await expect(samples).to_have_count(4); await expect(pg.get_by_test_id("sample-badge").filter(visible=True)).to_have_count(4)
        await expect(pg.get_by_test_id("completed-trade").filter(visible=True).get_by_test_id("sample-badge")).to_have_count(0)
        await expect(samples.first.get_by_test_id("trade-count-mine")).to_have_text("2")
        await samples.first.get_by_role("button",name="Go to chat",exact=True).click()
        await expect(pg.get_by_text("This is a sample trade, so there's nothing to open.").filter(visible=True)).to_be_visible()
        assert pg.url.endswith("/trade-history"), pg.url
        # a visible line sits between every two trades
        lines=pg.get_by_test_id("trade-divider").filter(visible=True)
        await expect(lines).to_have_count(5); assert (await lines.first.bounding_box())["height"]>=1
        await pg.screenshot(path="/tmp/trade-history.png")
        await btn("Trade").click()
        sheet=pg.get_by_test_id("trade-sheet-items").filter(visible=True)
        await expect(sheet).to_be_visible(); assert pg.url.endswith("/trade-history"), pg.url
        # the panel slides in from the right and rests against the right edge, leaving the page visible on the left
        await pg.wait_for_function("""() => { const r = document.querySelector('[data-testid="side-panel"]').getBoundingClientRect(); return r.left > 40 && Math.round(r.right) === 390; }""")
        await pg.screenshot(path="/tmp/trade-sheet.png")
        await expect(sheet.get_by_text("You got",exact=True)).to_be_visible(); await expect(sheet.get_by_text("Old Lamp",exact=True)).to_be_visible()
        await pg.screenshot(path="/tmp/trade-sheet.png")
        await pg.get_by_test_id("side-panel-scrim").click(position={"x":10,"y":400})
        await expect(sheet).to_have_count(0)
        await btn("Review").click()
        sheet=pg.get_by_test_id("trade-sheet-reviews").filter(visible=True)
        await expect(sheet.get_by_text("Great trade",exact=True)).to_be_visible(); await expect(sheet.get_by_text("Fast and friendly",exact=True)).to_be_visible()
        await expect(sheet.get_by_text("You got",exact=True)).to_be_visible(); await expect(sheet.get_by_text("You gave",exact=True)).to_be_visible(); await expect(sheet.get_by_text("Their review",exact=True)).to_have_count(0)
        await pg.get_by_test_id("side-panel-scrim").click(position={"x":10,"y":400})
        await expect(sheet).to_have_count(0)
        await pg.get_by_test_id("completed-trade").filter(visible=True).nth(1).get_by_role("button",name="Review",exact=True).click()
        await expect(pg.get_by_test_id("no-review").filter(visible=True)).to_have_count(2)
        await pg.get_by_test_id("side-panel-scrim").click(position={"x":10,"y":400})
        await pg.route("**/api/public/conversations/**",lambda r: J(r,{"messages":[]}))
        await btn("Go to chat").click()
        await pg.wait_for_url("**/chat/66666666-6666-4666-8666-666666666661*")
        r=await ctx.request.get("http://localhost:8080/api/public/me/trades"); assert r.status==401, r.status
        r=await ctx.request.get("http://localhost:8080/api/public/users/55555551-5555-4555-8555-555555555555"); assert r.status==401, r.status
        r=await ctx.request.get("http://localhost:8080/api/public/users/55555551-5555-4555-8555-555555555555/followers"); assert r.status==401, r.status
        print("OK",errs); await b.close()
asyncio.run(main())
