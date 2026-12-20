import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
conv=lambda i,mine: {"id":f"66666666-6666-4666-8666-66666666666{i}","otherName":"Itamar","otherAvatarUrl":None,"theirItemName":"Guitar","theirItemImageUrl":"https://picsum.photos/seed/g/200","lastMessage":"Hi! I'm interested in trading my item","updatedAt":"2026-12-16T18:00:00.000Z","status":"pending",**({"myItemImageUrl":"https://picsum.photos/seed/m/200"} if mine else {})}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844},timezone_id="America/Chicago"); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        # the second chat is in the older shape, with no photo of your own item
        await pg.route("**/api/public/me/conversations*",lambda r: J(r,{"conversations":[conv(1,True),conv(2,False)]}))
        await pg.goto("http://localhost:8081/messages")
        await expect(pg.get_by_text("12/16/2026").filter(visible=True)).to_have_count(2)
        await expect(pg.get_by_test_id("my-item-photo").filter(visible=True)).to_have_count(1)
        await pg.screenshot(path="m.png",clip={"x":0,"y":0,"width":390,"height":260})
        r=await ctx.request.get("http://localhost:8080/api/public/me/conversations")
        print("OK",errs,r.status); await b.close()
asyncio.run(main())
