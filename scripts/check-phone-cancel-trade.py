import asyncio, json, base64, time
from playwright.async_api import async_playwright, expect
# In a chat's trade details, the person who sent a still-waiting request sees "Cancel request"; it asks first,
# then cancels. The person who received it sees no such button.
UID="33333333-3333-4333-8333-333333333333"; CID="77777777-7777-4777-8777-777777777777"; OID="88888888-8888-4888-8888-888888888888"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
async def run(p, can_cancel):
    b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844})
    await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
    pg=await ctx.new_page(); state={"status":"pending","cancels":0}
    async def conv(route):
        url=route.request.url.split("?")[0]
        if url.endswith("/cancel"):
            state["cancels"]+=1; state["status"]="rejected"; return await J(route,{"id":CID,"status":"rejected"})
        if url.endswith("/messages"): return await J(route,{"messages":[]})
        it=lambda i,n: {"id":i,"name":n,"imageUrl":None}
        await J(route,{"id":CID,"otherName":"maya_r","otherAvatarUrl":None,"otherUserId":OID,"status":state["status"],
            "theirItems":[it("99999999-9999-4999-8999-999999999991","Old Lamp")],"myItems":[it("99999999-9999-4999-8999-999999999992","Blue Bike")],
            "canCancel":can_cancel and state["status"]=="pending"})
    await pg.route("**/api/public/conversations/*",conv); await pg.route("**/api/public/conversations/*/*",conv)
    await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
    try:
        await pg.goto(f"http://localhost:8081/chat/{CID}")
        await pg.get_by_test_id("trade-details-button").filter(visible=True).click()
        await expect(pg.get_by_test_id("trade-details")).to_contain_text("Old Lamp")
        btn=pg.get_by_test_id("cancel-trade")
        if not can_cancel:
            await expect(btn).to_have_count(0); print("receiver OK"); return
        await expect(btn).to_be_visible(); box=await btn.bounding_box(); assert box["height"]>=44, box
        assert box["y"]+box["height"]>700, box  # pinned to the bottom of the screen
        await pg.screenshot(path="details.png")
        await btn.click()
        prompt=pg.get_by_test_id("cancel-trade-prompt"); await expect(prompt).to_contain_text("Cancel trade request?")
        await pg.screenshot(path="prompt.png")
        # Keep trade changes nothing
        await prompt.get_by_role("button",name="Keep trade",exact=True).click()
        await expect(prompt).to_have_count(0); assert state["cancels"]==0
        await btn.click(); await pg.get_by_test_id("cancel-trade-prompt").get_by_role("button",name="Yes, cancel",exact=True).click()
        await expect(pg.get_by_test_id("trade-details")).to_contain_text("Trade request ended")
        await expect(btn).to_have_count(0); assert state["cancels"]==1, state
        print("sender OK")
    except Exception as e:
        print(str(e)[:1500]); print((await pg.locator("body").aria_snapshot())[:2500])
    finally:
        await b.close()
async def main():
    async with async_playwright() as p:
        await run(p, True); await run(p, False)
asyncio.run(main())
