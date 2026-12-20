# Settings > Dark mode switch: follows the phone until changed, then the choice sticks across a reload.
import asyncio, json, base64, re, time
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True)
        ctx=await b.new_context(viewport={"width":390,"height":844},color_scheme="dark"); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        html=pg.locator("html")
        sw=pg.get_by_role("switch",name="Dark mode").filter(visible=True)
        await pg.goto("http://localhost:8081/settings")
        await expect(sw).to_be_checked()  # follows the (dark) phone until changed
        await expect(html).to_have_class("dark")
        # It sits low in the list: under Privacy policy, above Log out.
        ys=[(await pg.get_by_text(t,exact=True).filter(visible=True).bounding_box())["y"] for t in ("Privacy policy","Dark mode","Log out")]
        assert ys==sorted(ys), ys
        await sw.click()
        await expect(sw).not_to_be_checked()
        await expect(html).not_to_have_class("dark")
        # Log out and Delete account sit in their own group, set apart from the rows above.
        ab=await pg.get_by_test_id("appearance").filter(visible=True).bounding_box(); gb=await pg.get_by_test_id("account-actions").filter(visible=True).bounding_box()
        assert gb["y"]-(ab["y"]+ab["height"])>=40,(ab,gb)
        await expect(pg.get_by_test_id("account-actions").filter(visible=True).get_by_text("Delete account",exact=True)).to_be_visible()
        await pg.screenshot(path="/tmp/browser/appearance/light.png")
        await pg.reload()
        await expect(sw).not_to_be_checked()
        await expect(html).not_to_have_class("dark")  # the choice is remembered
        await sw.click()
        await expect(html).to_have_class("dark")
        await expect(sw).to_be_checked()
        await pg.screenshot(path="/tmp/browser/appearance/dark.png")
        assert not errs, errs
        print("ok"); await b.close()
asyncio.run(main())
