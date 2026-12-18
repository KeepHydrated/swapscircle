import asyncio, urllib.parse
from playwright.async_api import async_playwright, expect
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True)
        pg=await b.new_page(viewport={"width":390,"height":844}); seen=[]
        async def local(route):
            # Quick view calls the saved copy of the backend; this run answers from the copy being edited.
            u=route.request.url; path=u.split("/api/public/",1)[1]
            if path.startswith("items?"): seen.append(urllib.parse.unquote(path))
            r=await pg.context.request.get("http://localhost:8080/api/public/"+path)
            await route.fulfill(status=r.status,content_type="application/json",body=await r.text())
        await pg.route("**/api/public/items?*",local)
        await pg.route("**/api/public/item-categories*",local)
        await pg.goto("http://localhost:8081")
        cards=pg.get_by_test_id("like-heart")
        await expect(cards).to_have_count(30)
        btn=lambda n: pg.get_by_role("button",name=n,exact=True)
        try:
            await expect(btn("Electronics")).to_have_count(0)
            await btn("Category").click()
            await btn("Electronics").click()
            await btn("Home & Garden").click()
            await btn("Category, 2 chosen").click()  # close the category menu
            await expect(btn("Electronics")).to_be_visible(); await expect(btn("Home & Garden")).to_be_visible()
            await expect(cards).to_have_count(15)
            await pg.screenshot(path="a.png",clip={"x":0,"y":0,"width":390,"height":420})
            await btn("Electronics").click()
            await btn("Other Electronics").click()
            await expect(btn("Electronics, 1 chosen")).to_be_visible()
            await expect(cards).to_have_count(6)
            await pg.screenshot(path="b.png",clip={"x":0,"y":0,"width":390,"height":520})
            await btn("Other Electronics").click()
            await expect(cards).to_have_count(15)
            await btn("Other Electronics").click()
            await expect(cards).to_have_count(6)
            # dropping the category removes its dropdown and its choice
            await btn("Category, 2 chosen").click()
            await pg.get_by_role("button",name="Electronics",exact=True).last.click()
            await expect(btn("Electronics, 1 chosen")).to_have_count(0)
            await expect(cards).to_have_count(5)
        except Exception:
            await pg.screenshot(path="x.png"); print(seen); print(await cards.count()); print((await pg.locator("body").aria_snapshot())[:2500]); raise
        print("OK",seen[-3:]); await b.close()
asyncio.run(main())
