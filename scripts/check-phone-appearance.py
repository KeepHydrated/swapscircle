# Settings > Appearance: Light and Dark pin the look, it survives a reload, and "Phone setting" follows the phone again.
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
        ctx=await b.new_context(viewport={"width":390,"height":844},color_scheme="dark")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        html=pg.locator("html")
        tab=lambda n: pg.get_by_role("tab",name=n,exact=True).filter(visible=True)
        # The web build does not expose the selected state, so read the bold label.
        picked=lambda n: expect(tab(n).get_by_text(n,exact=True)).to_have_class(re.compile("font-semibold"))
        await pg.goto("http://localhost:8081/settings")
        await picked("Phone setting")
        await expect(html).to_have_class("dark")  # follows the (dark) phone
        await tab("Light").click()
        await picked("Light")
        await expect(html).not_to_have_class("dark")
        await pg.screenshot(path="/tmp/browser/appearance/light.png")
        await pg.reload()
        await picked("Light")
        await expect(html).not_to_have_class("dark")  # the choice is remembered
        await pg.emulate_media(color_scheme="light")
        await tab("Dark").click()
        await expect(html).to_have_class("dark")  # dark on a light phone
        await pg.screenshot(path="/tmp/browser/appearance/dark.png")
        await tab("Phone setting").click()
        await expect(html).not_to_have_class("dark")
        assert not errs, errs
        print("ok"); await b.close()
asyncio.run(main())
