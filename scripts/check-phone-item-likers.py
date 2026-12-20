import asyncio, json, base64, re, time
from playwright.async_api import async_playwright, expect
# On your own item the heart shows the number of likes and opens a side panel of the people who liked it;
# someone else's item keeps its ordinary like button and never asks who liked it.
UID="33333333-3333-4333-8333-333333333333"; IID="77777777-7777-4777-8777-777777777777"; OID="88888888-8888-4888-8888-888888888888"
P1="99999999-9999-4999-8999-999999999991"; P2="99999999-9999-4999-8999-999999999992"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844}); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]; asked=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        # a real listing's shape, from the live backend
        r=await ctx.request.get("http://localhost:8080/api/public/items"); first=(await r.json())["items"][0]
        real=await (await ctx.request.get(f"http://localhost:8080/api/public/items/{first['id']}?input="+json.dumps({"id":first["id"]}))).json()
        async def item(route):
            url=route.request.url.split("?")[0]; iid=IID if IID in url else OID
            if url.endswith("/like"): return await J(route,{"liked":False})
            if url.endswith("/likers"):
                asked.append(iid)
                return await J(route,{"people":[{"userId":P1,"name":"maya_r","avatarUrl":None,"following":False,"rating":4.5,"reviewCount":2,"tradesCompleted":1},{"userId":P2,"name":"jordan_p","avatarUrl":None,"following":True,"rating":None,"reviewCount":0,"tradesCompleted":3}]})
            if url.endswith("/owner-items"): return await J(route,{"items":[]})
            await J(route,{**real,"id":iid,"name":"Old Lamp","mine":iid==IID,"liked":False,"likeCount":2})
        await pg.route("**/api/public/items/*",item); await pg.route("**/api/public/items/*/*",item)
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        btn=lambda n: pg.get_by_role("button",name=n,exact=True).filter(visible=True)
        try:
            await pg.goto(f"http://localhost:8081/item/{IID}")
            heart=btn("2 likes, see who liked it"); await expect(heart).to_be_visible(); await expect(heart).to_contain_text("2")
            box=await heart.bounding_box(); assert box["height"]>=44 and box["width"]>=44, box
            await pg.screenshot(path="own.png")
            await heart.click()
            rows=pg.get_by_test_id("follow-row").filter(visible=True); await expect(rows).to_have_count(2)
            await expect(rows.nth(0)).to_contain_text("maya_r"); await expect(rows.nth(1)).to_contain_text("jordan_p")
            await expect(rows.nth(0).get_by_test_id("row-follow")).to_be_visible(); await expect(rows.nth(1).get_by_test_id("row-following")).to_be_visible()
            await expect(pg.get_by_test_id("sample-badge")).to_have_count(0)
            # each person shows their rating and number of trades under their name
            await expect(rows.nth(0).get_by_test_id("person-standing")).to_contain_text("4.5 (2) · 1 trade"); await expect(rows.nth(1).get_by_test_id("person-standing")).to_have_text("No reviews yet · 3 trades")
            await pg.wait_for_function("document.querySelector('[data-testid=\"follow-row\"]').getBoundingClientRect().left < 120")
            await pg.screenshot(path="panel.png")
            # a person opens their profile
            await btn("maya_r's profile").click(); await expect(pg).to_have_url(re.compile(f"/user/{P1}"))
            # someone else's item: the ordinary like button, and nobody is asked who liked it
            await pg.goto(f"http://localhost:8081/item/{OID}")
            await expect(btn("Like, 2 likes")).to_be_visible(); await expect(pg.get_by_role("button",name="see who liked it")).to_have_count(0)
            assert asked==[IID], asked
            print("OK",errs)
        except Exception as e:
            print(str(e)[:1500]); print((await pg.locator("body").aria_snapshot())[:2500])
        await b.close()
asyncio.run(main())
