import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
msg=lambda i,t,sup,at,imgs=(): {"id":f"8888888{i}-8888-4888-8888-888888888888","text":t,"imageUrls":list(imgs),"fromSupport":sup,"sentAt":at}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
PNG="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844},timezone_id="America/Chicago"); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]; sent=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        stored=[msg(1,"We're looking into it",True,"2026-12-17T20:41:00+00:00")]
        async def support(r):
            if r.request.method=="POST":
                body=json.loads(r.request.post_data); sent.append(body)
                n=len(body.get("photos",[]))
                m=msg(1+len(sent),body.get("text") or f"Sent {n} image",False,"2026-12-18T01:05:00+00:00",[PNG]*n); stored.insert(0,m); await J(r,m)
            else: await J(r,{"messages":stored})
        await pg.route("**/api/public/me/support*",support)
        await pg.goto("http://localhost:8081/settings")
        # Settings has a row that opens the customer service page
        await pg.get_by_role("button",name="Contact customer service",exact=True).filter(visible=True).click()
        await expect(pg).to_have_url("http://localhost:8081/support")
        await expect(pg.get_by_test_id("support-intro").filter(visible=True)).to_be_visible()
        # the heading is pinned right under the back arrow, above the messages
        top=await pg.get_by_test_id("support-intro").filter(visible=True).bounding_box()
        assert top["y"]<120, top
        await expect(pg.get_by_text("We're looking into it").filter(visible=True)).to_be_visible()
        # a short chat starts right under the heading, not at the bottom of the page
        first=await pg.get_by_text("We're looking into it").filter(visible=True).bounding_box()
        assert first["y"]<top["y"]+top["height"]+60, (first, top)
        # the page carries no "Customer service" title, only the line that says what it is for
        await expect(pg.get_by_text("Customer service",exact=True)).to_have_count(0)
        box=pg.get_by_label("Message customer service",exact=True).filter(visible=True)
        send=pg.get_by_role("button",name="Send",exact=True).filter(visible=True)
        await expect(send).to_be_disabled()
        await box.fill("  My item won't post  ")
        await send.click()
        # the message is sent trimmed, shows in the chat, and the box empties
        await expect(pg.get_by_text("My item won't post",exact=True).filter(visible=True)).to_have_count(1)
        await expect(box).to_have_value("")
        assert sent==[{"text":"My item won't post"}], sent
        # a photo can be attached, previewed, and sent on its own; it shows in the chat without stand-in text
        async with pg.expect_file_chooser() as fc:
            await pg.get_by_role("button",name="Add photo",exact=True).filter(visible=True).click()
        await (await fc.value).set_files("/tmp/browser/support/photo.jpg")
        await expect(pg.get_by_role("img",name="Photo to send",exact=True)).to_be_visible()
        await expect(send).to_be_enabled()
        await send.click()
        await expect(pg.get_by_role("img",name="Photo",exact=True)).to_have_count(1)
        await expect(pg.get_by_role("img",name="Photo to send",exact=True)).to_have_count(0)
        await expect(pg.get_by_text("Sent 1 image")).to_have_count(0)
        assert len(sent)==2 and "text" not in sent[1] and len(sent[1]["photos"])==1 and sent[1]["photos"][0].startswith("/9j/"), sent[1].keys()
        await pg.screenshot(path="/tmp/support.png")
        assert not errs, errs
        print("OK"); await b.close()
asyncio.run(main())
