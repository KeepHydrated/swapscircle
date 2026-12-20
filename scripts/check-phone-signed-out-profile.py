import asyncio, re
from playwright.async_api import async_playwright, expect
U="2f02871c-38b1-418a-978f-43ab5f99ef2f"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={"width":390,"height":844})
        pg.on("response", lambda r: "api/public" in r.url and print(r.status, r.url[:140]))
        pg.on("console", lambda m: m.type=="error" and print("C", m.text[:300]))
        async def fwd(r):
            u="http://localhost:8080"+r.request.url.split(".lovable.app",1)[1]
            resp=await pg.context.request.get(u)
            await r.fulfill(status=resp.status,content_type="application/json",body=await resp.text())
        await pg.route("**/api/public/users/**",fwd)
        await pg.goto(f"http://localhost:8081/user/{U}")
        try:
            await expect(pg.get_by_role("heading", name="John Smit").filter(visible=True)).to_be_visible(timeout=30000)
            await expect(pg.get_by_role("button", name="Log in to follow and trade").filter(visible=True)).to_be_visible()
            await expect(pg.get_by_text(re.compile(r"\d+ trades?")).filter(visible=True)).to_be_visible()
            await expect(pg.get_by_role("button", name=re.compile(r"^\d+ followers?$")).filter(visible=True)).to_be_visible()
            await pg.get_by_role("button", name=re.compile(r"^\d+ following$")).filter(visible=True).click()
            await expect(pg).to_have_url(re.compile("/login"))
            print("OK")
        except Exception as e:
            print(e); print(await pg.locator("body").aria_snapshot())
        await pg.screenshot(path="/tmp/browser/anon-profile/a.png"); await b.close()
asyncio.run(main())
