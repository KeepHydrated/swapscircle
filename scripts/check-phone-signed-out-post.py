import asyncio, json
from playwright.async_api import async_playwright, expect
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844}); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        pg=await ctx.new_page(); calls=[]
        async def opts(route):
            r=await ctx.request.get("http://localhost:8080/api/public/item-form-options"); await route.fulfill(status=r.status,content_type="application/json",body=await r.text())
        async def me(route):
            calls.append(route.request.url); await route.fulfill(status=401,content_type="application/json",body="{}")
        await pg.route("**/api/public/item-form-options*",opts)
        await pg.route("**/api/public/me/**",me)
        btn=lambda n: pg.get_by_role("button",name=n,exact=True).filter(visible=True)
        head=lambda t: expect(pg.get_by_role("heading",name=t,exact=True).filter(visible=True)).to_be_visible()
        try:
            await pg.goto("http://localhost:8081/post")
            await head("Add photos of your item")
            async with pg.expect_file_chooser() as fc: await btn("Add a photo").click()
            await (await fc.value).set_files("/tmp/pic.jpg")
            await expect(btn("Remove photo 1")).to_be_visible()
            nxt=btn("Next"); await nxt.click(); await head("What is it?")
            await pg.get_by_label("Name",exact=True).fill("Road bike"); await nxt.click(); await head("Tell people about it")
            await pg.get_by_label("Description",exact=True).fill("Rides well"); await nxt.click()
            await btn("Home & Garden").click(); await btn("Furniture").click(); await nxt.click()
            await btn("Like New").click(); await nxt.click()
            await btn("$100-250").click(); await nxt.click()
            await head("What would you trade it for?"); await btn("Electronics").click()
            await pg.get_by_test_id("wanted-subcategories").filter(visible=True).get_by_role("button").first.click(); await nxt.click()
            for _ in range(6):
                if await btn("Log in to post").count(): break
                ch=pg.get_by_role("button").filter(visible=True).filter(has_text="Good")
                if await ch.count(): await ch.first.click()
                ch=pg.get_by_role("button").filter(visible=True).filter(has_text="$0-50")
                if await ch.count(): await ch.first.click()
                await nxt.click()
            await pg.screenshot(path="last.png")
            await btn("Log in to post").click()
            await expect(pg).to_have_url("http://localhost:8081/login")
            assert calls==[], calls   # nothing is uploaded or saved for a visitor
            await pg.go_back(); await expect(btn("Log in to post")).to_be_visible()   # answers are still there
            print("OK")
        except Exception as e:
            print(e); print(await pg.locator("body").aria_snapshot()); await pg.screenshot(path="fail.png")
        await b.close()
asyncio.run(main())
