import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"; OTHER="55555551-5555-4555-8555-555555555555"; ASK="44444444-4444-4444-8444-444444444441"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
state={"friendship":"none","calls":[],"asking":[{"userId":ASK,"name":"Aneesha D","avatarUrl":None}]}
other=lambda: {"name":"Itamar","avatarUrl":None,"bio":"Trades bikes","memberSince":2026,"tradesCompleted":1,"rating":None,"reviewCount":0,"friendCount":1 if state["friendship"]=="friends" else 0,"friendship":state["friendship"],"items":[]}
mine=lambda: {"name":"nadia_h","username":"nadia_h","location":None,"avatarUrl":None,"bio":None,"memberSince":2025,"tradesCompleted":2,"rating":None,"reviewCount":0,"friendCount":2,"friendRequestCount":len(state["asking"]),"items":[]}
async def friendship(r):
    m=r.request.method; body=json.loads(r.request.post_data or "{}"); state["calls"].append((m,body))
    if "44444444" in r.request.url:
        state["asking"]=[]; return await J(r,{"friendship":"friends" if body.get("accept") else "none"})
    state["friendship"]={"POST":"requested","DELETE":"none"}.get(m) or ("friends" if body.get("accept") else "none")
    await J(r,{"friendship":state["friendship"]})
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844})
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        await pg.route(f"**/api/public/users/{OTHER}*",lambda r: J(r,other()))
        await pg.route("**/api/public/users/*/friendship*",friendship)
        await pg.route("**/api/public/me/profile*",lambda r: J(r,mine()))
        await pg.route("**/api/public/me/friend-requests*",lambda r: J(r,{"requests":state["asking"]}))
        tid=lambda t: pg.get_by_test_id(t).filter(visible=True)
        await pg.goto(f"http://localhost:8081/user/{OTHER}")
        # add, then take the request back
        await tid("friend-add").click(); await expect(tid("friend-cancel")).to_be_visible()
        await pg.screenshot(path="/tmp/friend-requested.png",clip={"x":0,"y":0,"width":390,"height":360})
        await tid("friend-cancel").click(); await expect(tid("friend-add")).to_be_visible()
        assert [c[0] for c in state["calls"]]==["POST","DELETE"], state["calls"]
        # their request to me: accept makes us friends, and the count follows
        state["friendship"]="incoming"; await pg.reload()
        await expect(tid("friend-decline")).to_be_visible()
        await tid("friend-accept").click(); await expect(tid("friend-friends")).to_be_visible()
        assert state["calls"][-1]==("PATCH",{"accept":True}), state["calls"]
        await expect(pg.get_by_role("button",name="1 friend",exact=True).filter(visible=True)).to_be_visible()
        # ending a friendship asks first
        await tid("friend-friends").click(); await tid("friend-keep").click(); await expect(tid("friend-friends")).to_be_visible()
        assert state["calls"][-1][0]=="PATCH"
        await tid("friend-friends").click(); await pg.screenshot(path="/tmp/friend-remove.png",clip={"x":0,"y":0,"width":390,"height":360})
        await tid("friend-remove").click(); await expect(tid("friend-add")).to_be_visible()
        assert state["calls"][-1][0]=="DELETE"
        # my own profile lists who is asking; answering clears the row and the link
        await pg.goto("http://localhost:8081/profile")
        link=pg.get_by_role("button",name="1 friend request",exact=True).filter(visible=True)
        await link.click(); await expect(pg.get_by_test_id("friend-request")).to_have_count(4)  # one real, three labelled samples
        await expect(pg.get_by_test_id("sample-badge")).to_have_count(3)
        await pg.screenshot(path="/tmp/friend-requests-panel.png")
        await pg.get_by_role("button",name="Accept Aneesha D",exact=True).click()
        await expect(pg.get_by_test_id("friend-request")).to_have_count(3)
        assert state["calls"][-1]==("PATCH",{"accept":True}), state["calls"]
        # answering a sample only drops it from the list: nothing is sent
        sent=len(state["calls"]); await pg.get_by_role("button",name="Decline Priya S",exact=True).click()
        await expect(pg.get_by_test_id("friend-request")).to_have_count(2); assert len(state["calls"])==sent
        await pg.get_by_test_id("side-panel-scrim").click(position={"x":10,"y":400})
        # the link stays at zero and still opens the (empty) list
        zero=pg.get_by_role("button",name="0 friend requests",exact=True).filter(visible=True)
        await expect(zero).to_be_visible(); await pg.screenshot(path="/tmp/friend-requests-zero.png",clip={"x":0,"y":0,"width":390,"height":200})
        await zero.click(); await expect(pg.get_by_test_id("friend-request")).to_have_count(2)
        # the real routes refuse a caller who isn't signed in
        for m,u in [("post",f"users/{OTHER}/friendship"),("patch",f"users/{OTHER}/friendship"),("delete",f"users/{OTHER}/friendship"),("get","me/friend-requests")]:
            r=await getattr(ctx.request,m)(f"http://localhost:8080/api/public/{u}"); assert r.status==401,(m,u,r.status)
        print("OK",errs); await b.close()
asyncio.run(main())
