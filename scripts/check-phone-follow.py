# Following in the phone app: Follow on someone's profile takes effect at once, and follower and following counts open their lists.
import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"; OTHER="55555551-5555-4555-8555-555555555555"; ANN="44444444-4444-4444-8444-444444444441"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
state={"following":False,"calls":[]}
person=lambda i,n,f=False: {"userId":i,"name":n,"avatarUrl":None,"following":f}
other=lambda: {"name":"Itamar","avatarUrl":None,"bio":"Trades bikes","memberSince":2026,"tradesCompleted":1,"rating":None,"reviewCount":0,"friendCount":0,"friendship":"none","followerCount":3 if state["following"] else 2,"followingCount":1,"following":state["following"],"items":[]}
mine={"name":"nadia_h","username":"nadia_h","location":None,"avatarUrl":None,"bio":None,"memberSince":2025,"tradesCompleted":2,"rating":None,"reviewCount":0,"friendCount":0,"friendRequestCount":0,"followerCount":1,"followingCount":2,"items":[]}
async def users(r):
    u=r.request.url.split("/api/public/")[1].split("?")[0]; m=r.request.method
    if u.endswith("/follow"):
        state["calls"].append(m); state["following"]=m=="POST"
        return await J(r,{"following":state["following"],"followerCount":3 if state["following"] else 2})
    if u.endswith("/followers"): return await J(r,{"people":[person(ANN,"Aneesha D"),person(UID,"nadia_h",None)]})
    if u.endswith("/following"): return await J(r,{"people":[person(ANN,"Aneesha D"),person(OTHER,"Itamar")]})
    await J(r,other())
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844}); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        await pg.route("**/api/public/users/**",users)
        await pg.route("**/api/public/me/profile*",lambda r: J(r,mine))
        tid=lambda t: pg.get_by_test_id(t).filter(visible=True); btn=lambda n: pg.get_by_role("button",name=n,exact=True).filter(visible=True)
        await pg.goto(f"http://localhost:8081/user/{OTHER}")
        # one tap follows, with nothing to accept, and the count follows suit; another tap unfollows
        await expect(btn("2 followers")).to_be_visible(); await expect(btn("1 following")).to_be_visible()
        await tid("follow-follow").click(); await expect(tid("follow-following")).to_be_visible(); await expect(btn("3 followers")).to_be_visible()
        await pg.screenshot(path="/tmp/follow-profile.png",clip={"x":0,"y":0,"width":390,"height":360})
        await tid("follow-following").click(); await expect(tid("follow-follow")).to_be_visible(); await expect(btn("2 followers")).to_be_visible()
        assert state["calls"]==["POST","DELETE"], state["calls"]
        # no friend buttons or requests are left
        for t in ["Add friend","friend request","friends"]: await expect(pg.get_by_text(t,exact=False).filter(visible=True)).to_have_count(0)
        # their followers slide in over the profile; the preview adds four labelled samples that open no profile
        await btn("2 followers").click(); await expect(pg.get_by_test_id("follow-row")).to_have_count(6); await expect(pg.get_by_test_id("sample-badge")).to_have_count(4)
        # each person can be followed right from the list, except my own row; a sample only switches here
        await expect(pg.get_by_test_id("row-follow")).to_have_count(5)
        await expect(pg.get_by_role("button",name="Follow nadia_h",exact=True)).to_have_count(0)
        n=len(state["calls"])
        await btn("Follow Aneesha D").click(); await expect(btn("Unfollow Aneesha D")).to_be_visible(); assert state["calls"][n:]==["POST"], state["calls"]
        await btn("Unfollow Aneesha D").click(); await expect(btn("Follow Aneesha D")).to_be_visible(); assert state["calls"][n:]==["POST","DELETE"], state["calls"]
        await btn("Follow Maya R").click(); await expect(btn("Unfollow Maya R")).to_be_visible(); assert len(state["calls"])==n+2, state["calls"]
        await pg.screenshot(path="/tmp/follow-rows.png")
        await pg.get_by_role("button",name="Maya R's profile",exact=True).click()
        await expect(pg.get_by_text("This is a sample person, so there's no profile to open.",exact=True)).to_be_visible()
        await btn("1 following").click(); await expect(pg.get_by_test_id("follow-row")).to_have_count(6)
        await pg.get_by_test_id("side-panel-scrim").click(position={"x":10,"y":400})
        # my own profile shows both counts and lists, and no friend requests
        await pg.goto("http://localhost:8081/profile")
        await expect(btn("1 follower")).to_be_visible(); await expect(btn("2 following")).to_be_visible()
        await expect(pg.get_by_text("friend",exact=False).filter(visible=True)).to_have_count(0)
        await pg.screenshot(path="/tmp/follow-own.png",clip={"x":0,"y":0,"width":390,"height":300})
        await btn("2 following").click(); await expect(pg.get_by_test_id("follow-row")).to_have_count(6)
        await pg.screenshot(path="/tmp/follow-list.png")
        await pg.get_by_role("button",name="Itamar's profile",exact=True).click(); await pg.wait_for_url(f"**/user/{OTHER}*")
        # Browse offers Following instead of Friends only
        await pg.route("**/api/public/items*",lambda r: (state["calls"].append(r.request.url), J(r,{"items":[],"nextOffset":None}))[1])
        await pg.route("**/api/public/item-categories*",lambda r: J(r,{"categories":[],"subcategories":{}}))
        await pg.goto("http://localhost:8081/")
        await expect(pg.get_by_text("Friends only",exact=True)).to_have_count(0)
        async with pg.expect_request(lambda r: "/api/public/items" in r.url and "followingOnly" in r.url):
            await pg.get_by_text("Following",exact=True).filter(visible=True).click()
        # the real routes refuse a caller who isn't signed in
        for m,u in [("post",f"users/{OTHER}/follow"),("delete",f"users/{OTHER}/follow"),("get",f"users/{OTHER}/followers"),("get",f"users/{OTHER}/following")]:
            r=await getattr(ctx.request,m)(f"http://localhost:8080/api/public/{u}"); assert r.status==401,(u,r.status)
        print("OK",errs); await b.close()
asyncio.run(main())
