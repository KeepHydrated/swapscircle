import asyncio
from playwright.async_api import async_playwright, expect
# The first item page opened in the app shows a two-card walkthrough (swipe, like), and never again after that.
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True)
        ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def local(route):
            path=route.request.url.split("/api/public/",1)[1]
            r=await ctx.request.get("http://localhost:8080/api/public/"+path)
            await route.fulfill(status=r.status,content_type="application/json",body=await r.text())
        await pg.route("**/api/public/items**",local)
        await pg.route("**/api/public/item-categories*",local)
        items=(await (await ctx.request.get("http://localhost:8080/api/public/items")).json())["items"]
        await pg.goto("http://localhost:8081")
        await pg.get_by_role("link",name=items[0]["name"],exact=True).first.click()
        intro=pg.get_by_test_id("item-intro")
        try:
            await expect(intro.get_by_role("heading",name="Swipe for more",exact=True)).to_be_visible()
            await pg.screenshot(path="1.png")
            await intro.get_by_role("button",name="Next",exact=True).click()
            await expect(intro.get_by_role("heading",name="Like it to save it",exact=True)).to_be_visible()
            await pg.screenshot(path="2.png")
            await intro.get_by_role("button",name="Got it",exact=True).click()
            await expect(intro).to_have_count(0)
            assert await pg.evaluate("localStorage.getItem('item-intro-seen')")=="1"
            await pg.reload()
            await expect(pg.get_by_role("heading",name=items[0]["name"],exact=True).filter(visible=True)).to_be_visible()
            await expect(intro).to_have_count(0)
        except Exception:
            print(await pg.locator("body").aria_snapshot()); raise
        assert not errs, errs
        print("OK")
        await b.close()
asyncio.run(main())
