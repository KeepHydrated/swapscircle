import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
prof={"name":"nadia_h","username":"nadia_h","location":None,"avatarUrl":None,"bio":None,"memberSince":2025,"tradesCompleted":2,"rating":None,"reviewCount":0,"friendCount":2,"items":[]}
friends={"friends":[{"userId":"44444444-4444-4444-8444-444444444441","name":"Aneesha D","avatarUrl":None},{"userId":"44444444-4444-4444-8444-444444444442","name":"Itamar","avatarUrl":None}]}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844})
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        await pg.route("**/api/public/me/profile*",lambda r: J(r,prof))
        await pg.route("**/api/public/me/friends*",lambda r: J(r,friends))
        await pg.goto("http://localhost:8081/profile")
        link=pg.get_by_role("button",name="2 friends",exact=True).filter(visible=True)
        await expect(link).to_be_visible()
        await pg.screenshot(path="/tmp/friends-profile.png",clip={"x":0,"y":0,"width":390,"height":300})
        await link.click()
        await expect(pg.get_by_text("Aneesha D",exact=True).filter(visible=True)).to_be_visible()
        await expect(pg.get_by_text("Itamar",exact=True).filter(visible=True)).to_be_visible()
        await pg.screenshot(path="/tmp/friends-list.png",clip={"x":0,"y":0,"width":390,"height":300})
        # the list is a panel over the profile, not another page; a friend opens their profile
        assert "/friends" not in pg.url, pg.url
        # the preview adds four labelled sample friends after the real ones; a sample opens no profile
        await expect(pg.get_by_test_id("friend-row")).to_have_count(6)
        await expect(pg.get_by_test_id("sample-badge")).to_have_count(4)
        await pg.screenshot(path="/tmp/friends-samples.png")
        await pg.get_by_role("button",name="Maya R's profile",exact=True).click()
        await expect(pg.get_by_text("This is a sample friend, so there's no profile to open.",exact=True)).to_be_visible()
        assert "/user/" not in pg.url, pg.url
        await link.click()
        await expect(pg.get_by_test_id("side-panel")).to_be_visible()
        await pg.route("**/api/public/users/44444444-*",lambda r: J(r,{"name":"Aneesha D","avatarUrl":None,"bio":None,"memberSince":2025,"tradesCompleted":0,"rating":None,"reviewCount":0,"friendCount":1,"items":[]}))
        await pg.get_by_role("button",name="Aneesha D's profile",exact=True).click()
        await pg.wait_for_url("**/user/44444444-4444-4444-8444-444444444441*")
        await expect(pg.get_by_text("Back to",exact=False).filter(visible=True)).to_have_count(0)  # the back arrow carries no text
        # the real route refuses a caller who isn't signed in
        r=await ctx.request.get("http://localhost:8080/api/public/me/friends"); assert r.status==401, r.status
        print("OK",errs); await b.close()
asyncio.run(main())
