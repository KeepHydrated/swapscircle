import asyncio
from playwright.async_api import async_playwright, expect
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True)
        ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:8081/login")
        await pg.get_by_role("link",name="Privacy policy",exact=True).filter(visible=True).click()
        await expect(pg.get_by_role("heading",name="What we collect").filter(visible=True)).to_be_visible()
        await expect(pg.get_by_text("support@swapscircle.com").filter(visible=True)).to_be_visible()
        await pg.screenshot(path="phone.png")
        await pg.goto("http://localhost:8081/settings")
        await pg.get_by_role("button",name="Privacy policy",exact=True).filter(visible=True).click()
        await expect(pg.get_by_role("heading",name="Deleting your account").filter(visible=True)).to_be_visible()
        w=await (await b.new_context(viewport={"width":1280,"height":1800})).new_page()
        w.on("pageerror",lambda e: errs.append(str(e)))
        await w.goto("http://localhost:8080/")
        await w.get_by_role("link",name="Privacy",exact=True).click()
        await expect(w.get_by_role("heading",name="Privacy Policy",exact=True)).to_be_visible()
        await expect(w.get_by_role("heading",name="Website statistics")).to_be_visible()
        await w.screenshot(path="web.png")
        print("OK",errs); await b.close()
asyncio.run(main())
