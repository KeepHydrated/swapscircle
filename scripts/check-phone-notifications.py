import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
# The bottom bar's middle spot is Notifications (not Post), its rows open a chat or a profile and are marked read,
# and posting starts from Add item on the profile, after Edit items.
UID="33333333-3333-4333-8333-333333333333"; OTHER="44444444-4444-4444-8444-444444444444"; CONV="55555555-5555-4555-8555-555555555555"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
n=lambda i,title,text,read,user=None,conv=None: {"id":f"7777777{i}-7777-4777-8777-777777777777","title":title,"text":text,"read":read,"createdAt":"2026-12-18T20:41:00+00:00","userId":OTHER if user else None,"userName":user,"userAvatarUrl":None,"conversationId":conv}
item={"id":"66666666-6666-4666-8666-666666666666","name":"Lamp","imageUrl":None,"liked":False,"mine":True,"likeCount":0}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844},timezone_id="America/Chicago")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]; marked=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        rows=[n(1,"New follower","sam started following you.",False,"sam"),n(2,"Trade accepted","The other party accepted your trade.",True,"sam",CONV),n(3,"Item removed","Your item was removed.",True)]
        async def notes(r):
            if r.request.method=="POST": marked.append(1); await J(r,{"read":True})
            else: await J(r,{"notifications":rows,"unread":1})
        await pg.route("**/api/public/me/notifications*",notes)
        await pg.route("**/api/public/me/profile*",lambda r: J(r,{"id":UID,"name":"tester","username":"tester","avatarUrl":None,"bio":"","rating":None,"reviewCount":0,"memberSince":"2026","tradesCompleted":0,"followerCount":0,"followingCount":0,"items":[item]}))
        try:
            await pg.goto("http://localhost:8081")
            await expect(pg.get_by_role("tab",name="Post")).to_have_count(0)
            # the bell carries the number not seen yet, and loses it once the list is opened
            bell=pg.get_by_role("tab",name="Notifications").filter(visible=True)
            await expect(bell).to_have_accessible_name("Notifications, 1 new"); await expect(bell).to_contain_text("1")
            await pg.screenshot(path="badge.png")
            await bell.click()
            await expect(bell).to_have_accessible_name("Notifications"); await expect(bell).not_to_contain_text("1")
            await expect(pg).to_have_url("http://localhost:8081/notifications")
            row=pg.get_by_test_id("notification").filter(visible=True)
            await expect(row).to_have_count(3)
            await expect(row.nth(0)).to_contain_text("sam started following you."); await expect(row.nth(0)).to_contain_text("Dec 18, 2026 2:41 PM")
            await expect(pg.get_by_test_id("unread-dot").filter(visible=True)).to_have_count(1)
            await pg.screenshot(path="list.png")
            await row.nth(0).click(); await expect(pg).to_have_url(f"http://localhost:8081/user/{OTHER}")
            await pg.go_back(); await row.nth(1).click(); await expect(pg).to_have_url(f"http://localhost:8081/chat/{CONV}?name=sam")
            assert marked, "opening the list marks it read"
            # posting now starts on the profile, after Edit items
            await pg.goto("http://localhost:8081/profile")
            names=["Edit profile","Edit items","Add item"]; boxes=[await pg.get_by_role("button",name=x,exact=True).filter(visible=True).bounding_box() for x in names]
            assert boxes[0]["x"]<boxes[1]["x"]<boxes[2]["x"] and len({round(b["y"]) for b in boxes})==1 and len({round(b["height"]) for b in boxes})==1, boxes
            await pg.screenshot(path="profile.png")
            await pg.get_by_role("button",name="Add item",exact=True).filter(visible=True).click()
            await expect(pg).to_have_url("http://localhost:8081/post")
            await expect(pg.get_by_role("heading",name="Add photos of your item",exact=True).filter(visible=True)).to_be_visible()
            await pg.screenshot(path="post.png")
        except Exception:
            print(await pg.locator("body").aria_snapshot()); raise
        assert not errs, errs
        print("OK")
        await b.close()
asyncio.run(main())
