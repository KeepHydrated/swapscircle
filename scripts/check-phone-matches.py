import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
m=lambda i,n: {"id":f"7777777{i}-7777-4777-8777-777777777777","name":n,"imageUrl":None,"category":"Entertainment","condition":"Good","priceMin":50,"priceMax":100,"wants":[],"liked":False,"mine":False,"myItemId":"88888888-8888-4888-8888-888888888888","myItemName":"Old Lamp","myItemImageUrl":None}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844}); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        await ctx.add_init_script("localStorage.setItem('trade-intro-seen','1')")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        txt=lambda t: pg.get_by_text(t,exact=True).filter(visible=True)
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        await pg.route("**/api/public/items?*",lambda r: J(r,{"items":[],"nextOffset":None}))
        await pg.route("**/api/public/item-categories*",lambda r: J(r,{"categories":[],"subcategories":{}}))
        box={"matches":[m(1,"Guitar"),m(2,"Record Player")],"hasListings":True}
        await pg.route("**/api/public/me/matches*",lambda r: J(r,box))
        await pg.goto("http://localhost:8081/")
        await pg.get_by_role("button",name="Matches",exact=True).filter(visible=True).click()
        # the page explains itself each visit: Got it closes it for now
        intro=pg.get_by_test_id("matches-intro").filter(visible=True)
        await expect(intro.get_by_text("What are matches?")).to_be_visible(); await pg.screenshot(path="/tmp/matches-intro.png")
        await intro.get_by_role("button",name="Got it",exact=True).click(); await expect(intro).to_have_count(0)
        await expect(txt("Guitar")).to_be_visible(); await expect(txt("Record Player")).to_be_visible()
        await expect(pg.get_by_test_id("matched-with").filter(visible=True)).to_have_count(2)
        # a match offers the check, which sends the matched item and opens the chat
        sent=[]
        async def tr(r): sent.append(r.request.post_data_json); await J(r,{"conversationId":"99999999-9999-4999-8999-999999999999","otherName":"Sam"})
        await pg.route("**/api/public/items/*/trade",tr)
        await pg.route("**/api/public/conversations/**",lambda r: J(r,{"messages":[]}))
        # the trade button is always there, with no hover: a phone has none
        await expect(pg.get_by_role("button",name="Trade for Guitar",exact=True).filter(visible=True)).to_be_visible()
        await expect(pg.get_by_test_id("trade-suggest")).to_have_count(0)
        await pg.screenshot(path="/tmp/matches.png",clip={"x":0,"y":0,"width":390,"height":420})
        await pg.get_by_role("button",name="Trade for Guitar",exact=True).filter(visible=True).click()
        await pg.wait_for_url("**/chat/**")
        assert sent[0]["offeredItemIds"]==["88888888-8888-4888-8888-888888888888"], sent
        # an ordinary listing offers the two arrows, which open the pick-your-items page
        plain={**m(3,"Camera"),"myItemId":None,"myItemName":None,"myItemImageUrl":None}; hit={**m(4,"Drum Kit"),"likeCount":0}
        await pg.unroute("**/api/public/items?*")
        await pg.route("**/api/public/items?*",lambda r: J(r,{"items":[plain,hit],"nextOffset":None}))
        await pg.route("**/api/public/me/profile*",lambda r: J(r,{"items":[]}))
        await pg.goto("http://localhost:8081/")
        # in Browse only the matching listing carries the circle of your item; arrows and check are always there
        await expect(txt("Camera")).to_be_visible()
        await expect(pg.get_by_test_id("matched-with").filter(visible=True)).to_have_count(1)
        await expect(pg.get_by_role("button",name="Trade for Drum Kit",exact=True).filter(visible=True)).to_be_visible()
        await expect(pg.get_by_test_id("trade-match").filter(visible=True)).to_have_count(1)
        await expect(pg.get_by_test_id("trade-suggest").filter(visible=True)).to_have_count(1)
        await pg.screenshot(path="/tmp/browse-hover.png",clip={"x":0,"y":120,"width":390,"height":300})
        await pg.get_by_role("button",name="Suggest a trade for Camera",exact=True).filter(visible=True).click()
        await pg.wait_for_url("**/trade/**")
        await pg.goto("http://localhost:8081/matches")
        # it comes back on the next visit until Don't show again, which is remembered on this phone
        await expect(intro).to_be_visible(); await intro.get_by_role("button",name="Don't show again",exact=True).click(); await expect(intro).to_have_count(0)
        await expect(txt("Guitar")).to_be_visible()
        await pg.goto("http://localhost:8081/matches"); await expect(txt("Guitar")).to_be_visible(); await expect(intro).to_have_count(0)
        await pg.screenshot(path="/tmp/matches0.png",clip={"x":0,"y":0,"width":390,"height":420})
        # someone with nothing posted is pointed to posting
        box["matches"]=[]; box["hasListings"]=False
        await pg.goto("http://localhost:8081/matches")
        # with no real matches, labeled samples show what the page looks like; nothing about them is saved or traded
        await expect(pg.get_by_test_id("sample-note").filter(visible=True)).to_contain_text("These are samples. Post an item")
        await expect(pg.get_by_test_id("sample-badge").filter(visible=True)).to_have_count(4)
        await expect(pg.get_by_test_id("matched-with").filter(visible=True)).to_have_count(4)
        # samples carry the heart and its count; liking one moves the number but saves nothing
        await expect(pg.get_by_test_id("like-heart").filter(visible=True)).to_have_count(4)
        await expect(pg.get_by_test_id("like-count").filter(visible=True).first).to_have_text("4")
        saved=[]; await pg.route("**/api/public/items/*/like*",lambda r: (saved.append(1), asyncio.ensure_future(J(r,{"liked":True})))[0])
        await pg.get_by_role("button",name="Like Mixing Console, 4 likes",exact=True).filter(visible=True).click()
        await expect(pg.get_by_role("button",name="Unlike Mixing Console, 5 likes",exact=True).filter(visible=True)).to_be_visible()
        assert saved==[], saved
        # every sample match shows the check, never the arrows, and sends nothing
        await expect(pg.get_by_test_id("trade-match").filter(visible=True)).to_have_count(4)
        await expect(pg.get_by_test_id("trade-suggest")).to_have_count(0)
        await pg.get_by_role("button",name="Trade for Mixing Console",exact=True).filter(visible=True).click()
        await expect(pg.get_by_text("This is a sample match, so no trade was sent.").filter(visible=True)).to_be_visible()
        assert "/matches" in pg.url, pg.url
        await pg.screenshot(path="/tmp/sample-check.png",clip={"x":0,"y":0,"width":390,"height":520})
        await expect(pg.get_by_role("button",name="Post an item",exact=True).filter(visible=True)).to_be_visible()
        await pg.screenshot(path="/tmp/sample-matches.png")
        box["hasListings"]=True
        await pg.goto("http://localhost:8081/matches")
        await expect(pg.get_by_test_id("sample-note").filter(visible=True)).to_contain_text("You have no matches yet")
        # a sample opens its own made-up page: labeled, likeable on the phone only, and its arrows send nothing
        asked=[]; pg.on("request",lambda r: asked.append(r.url) if "/api/public/items/" in r.url else None)
        await pg.get_by_role("link",name="Sample: Mixing Console",exact=True).filter(visible=True).click()
        await expect(pg).to_have_url("http://localhost:8081/item/sample-1")
        await expect(pg.get_by_role("heading",name="Mixing Console",exact=True).filter(visible=True)).to_be_visible()
        await expect(pg.get_by_text("Electronics · Audio").filter(visible=True)).to_be_visible()
        top=lambda n: pg.get_by_role("button",name=n,exact=True).filter(visible=True)
        await top("Like, 4 likes").click(); await expect(top("Unlike, 5 likes")).to_be_visible()
        # a match's top button is the check, not the arrows, and it has the three-dot menu
        await expect(top("Suggest a trade")).to_have_count(0)
        await top("Trade").click()
        await expect(pg.get_by_text("This is a sample match, so no trade was sent.").filter(visible=True)).to_be_visible()
        await top("More").click()
        for n in ["Trade for another item","Share link","Don't show this item again","Report item"]:
            await expect(pg.get_by_role("menuitem",name=n,exact=True)).to_be_visible()
        await pg.screenshot(path="/tmp/sample-menu.png")
        await pg.get_by_role("menuitem",name="Report item",exact=True).click()
        await expect(pg.get_by_text("This is a sample match, so there is nothing to report.").filter(visible=True)).to_be_visible()
        assert pg.url.endswith("/item/sample-1"), pg.url
        # a match's page carries the circle of your matching item on its photo, like the card does
        circle=pg.get_by_label("Matches your Film Camera",exact=True).filter(visible=True)
        await expect(circle).to_be_visible(); await expect(circle.locator("img")).to_be_visible()
        # the made-up owner sits at the bottom like on a real listing, and opens nothing
        who=pg.get_by_role("button",name="Maya R's profile",exact=True).filter(visible=True)
        await expect(who).to_contain_text("Maya R"); await expect(who).to_contain_text("4.8 (6)"); await expect(who).to_contain_text("Since 2025 · 7 trades completed")
        await who.scroll_into_view_if_needed(); await who.click()
        await expect(pg.get_by_text("This is a sample match, so there's no profile to open.").filter(visible=True)).to_be_visible()
        assert pg.url.endswith("/item/sample-1"), pg.url
        await pg.screenshot(path="/tmp/sample-page.png")
        assert asked==[] and saved==[], (asked,saved)
        await pg.goto("http://localhost:8081/"); await expect(pg.get_by_role("button",name="Matches",exact=True).filter(visible=True)).to_be_visible(); await pg.screenshot(path="/tmp/browse-m.png",clip={"x":0,"y":0,"width":390,"height":200})
        r=await ctx.request.get("http://localhost:8080/api/public/me/matches"); assert r.status==401, r.status
        print("OK",errs); await b.close()
asyncio.run(main())

