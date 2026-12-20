# The three dots on another person's profile in the phone app: Share, Report, Block, Close.
import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"; OTHER="55555551-5555-4555-8555-555555555555"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
calls=[]
other={"name":"Itamar","avatarUrl":None,"bio":"Trades bikes","memberSince":2026,"tradesCompleted":1,"rating":None,"reviewCount":0,"friendCount":0,"friendship":"none","items":[],"webUrl":f"https://swapscircle.com/other-person-profile?userId={OTHER}"}
async def note(r,d):
    calls.append((r.request.method,r.request.url.split("/api/public/")[1].split("?")[0],json.loads(r.request.post_data or "{}"))); await J(r,d)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844}); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        await ctx.add_init_script("window.__shared=[]; navigator.share=(d)=>{window.__shared.push(d);return Promise.resolve()}")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        await pg.route(f"**/api/public/users/{OTHER}*",lambda r: J(r,other))
        await pg.route(f"**/api/public/users/{OTHER}/report*",lambda r: note(r,{"reported":True}))
        await pg.route("**/api/public/me/blocked*",lambda r: note(r,{"userId":OTHER}))
        more=pg.get_by_role("button",name="More",exact=True).filter(visible=True)
        item=lambda n: pg.get_by_role("menuitem").filter(has_text=n)
        await pg.goto("http://localhost:8081/"); await pg.goto(f"http://localhost:8081/user/{OTHER}")
        await more.click()
        await expect(pg.get_by_role("menuitem")).to_contain_text(["Share","Report","Block","Close"])
        box=await more.bounding_box(); assert box["x"]+box["width"]>390-24, box  # far right
        await pg.screenshot(path="/tmp/profile-menu.png",clip={"x":0,"y":0,"width":390,"height":420})
        # Close only shuts the menu
        await item("Close").click(); await expect(pg.get_by_role("menuitem")).to_have_count(0); assert calls==[]
        await more.click(); await item("Share").click()
        shared=await pg.evaluate("window.__shared"); assert shared and OTHER in json.dumps(shared), shared
        # Report asks for a reason and a description, and goes in as a report about the person
        await more.click(); await item("Report").click()
        # the report page is about the person: their picture and name, with Fake Profile first
        await expect(pg.get_by_role("heading",name="Itamar",exact=True).filter(visible=True)).to_be_visible()
        first=await pg.get_by_text("Fake Profile",exact=True).filter(visible=True).bounding_box()
        last=await pg.get_by_text("Inappropriate Content",exact=True).filter(visible=True).bounding_box()
        assert (first["y"],first["x"])<(last["y"],last["x"]), (first,last)
        await pg.screenshot(path="/tmp/profile-report.png")
        await pg.get_by_text("Harassment",exact=True).filter(visible=True).click()
        await pg.get_by_label("Description").filter(visible=True).fill("Rude messages")
        await pg.get_by_role("button",name="Send report",exact=True).filter(visible=True).click()
        await expect(pg.get_by_text("Report sent",exact=True).filter(visible=True)).to_be_visible()
        assert calls==[("POST",f"users/{OTHER}/report",{"reason":"harassment","details":"Rude messages"})], calls
        await pg.get_by_role("button",name="Done",exact=True).filter(visible=True).click()
        # Block is saved, says so, and can be undone
        await more.click(); await item("Block").click()
        await expect(pg.get_by_text("Itamar is blocked",exact=True)).to_be_visible()
        assert calls[-1]==("POST","me/blocked",{"userId":OTHER}), calls
        async with pg.expect_request(lambda r: r.method=="DELETE" and f"me/blocked/{OTHER}" in r.url):
            await pg.get_by_text("Undo",exact=True).click()
        # the real routes refuse a caller who isn't signed in
        for m,u in [("post","me/blocked"),("post",f"users/{OTHER}/report")]:
            r=await getattr(ctx.request,m)(f"http://localhost:8080/api/public/{u}",data={}); assert r.status==401,(u,r.status)
        print("OK",errs); await b.close()
asyncio.run(main())
