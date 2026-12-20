import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"; CID="66666666-6666-4666-8666-666666666661"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
msg=lambda i,t,mine,at: {"id":f"8888888{i}-8888-4888-8888-888888888888","text":t,"imageUrls":[],"mine":mine,"sentAt":at}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844},timezone_id="America/Chicago"); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        await pg.route(f"**/api/public/conversations/{CID}/messages*",lambda r: J(r,{"messages":[msg(2,"Sure, deal",True,"2026-12-18T01:05:00+00:00"),msg(1,"Hello there",False,"2026-12-17T20:41:00+00:00"),msg(0,"Old one",False,None)]}))
        await pg.goto(f"http://localhost:8081/chat/{CID}?name=Itamar")
        await expect(pg.get_by_text("Hello there").filter(visible=True)).to_be_visible()
        await expect(pg.get_by_label("Message",exact=True).filter(visible=True)).not_to_be_focused()
        dates=pg.get_by_test_id("message-date").filter(visible=True)
        # each dated message carries its date and 12-hour time, in the phone's time zone; an undated one carries none
        await expect(dates).to_have_count(2)
        await expect(pg.get_by_text("Dec 17, 2026 2:41 PM",exact=True).filter(visible=True)).to_be_visible()
        await expect(pg.get_by_text("Dec 17, 2026 7:05 PM",exact=True).filter(visible=True)).to_be_visible()
        await pg.screenshot(path="/tmp/message-dates.png",clip={"x":0,"y":400,"width":390,"height":444})
        print("OK",errs); await b.close()
asyncio.run(main())
