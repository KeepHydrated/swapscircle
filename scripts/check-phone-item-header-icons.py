import asyncio
from playwright.async_api import async_playwright, expect
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True)
        for scheme in ["dark","light"]:
            ctx=await b.new_context(viewport={"width":390,"height":844},color_scheme=scheme); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')"); pg=await ctx.new_page(); errs=[]
            pg.on("pageerror",lambda e: errs.append(str(e)))
            async def local(route):
                path=route.request.url.split("/api/public/",1)[1]
                r=await ctx.request.get("http://localhost:8080/api/public/"+path)
                await route.fulfill(status=r.status,content_type="application/json",body=await r.text())
            await pg.route("**/api/public/items**",local)
            await pg.goto("http://localhost:8081/item/49fd9a66-e1f7-49b8-934d-7541a8f054cd")
            btn=lambda n: pg.get_by_role("button",name=n,exact=True).filter(visible=True)
            await expect(btn("Share")).to_be_visible(); await expect(btn("Like")).to_be_visible(); await expect(btn("Back")).to_be_visible()
            await pg.screenshot(path=f"{scheme}.png",clip={"x":0,"y":0,"width":390,"height":200})
            await btn("Back").click(); await expect(pg.get_by_test_id("like-heart").first).to_be_visible()
            print(scheme,"OK",errs); await ctx.close()
        await b.close()
asyncio.run(main())
