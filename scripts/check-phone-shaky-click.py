import asyncio, re
from playwright.async_api import async_playwright, expect
U="b5fbf0c4-f064-4be4-99cf-4d32a69b22fc"
async def sloppy(pg, link, dx):
    bx=await link.bounding_box()
    x=bx["x"]+bx["width"]/2; y=bx["y"]+bx["width"]/2
    await pg.mouse.move(x,y); await pg.mouse.down()
    await pg.mouse.move(x+dx,y+dx,steps=4); await pg.mouse.up()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await b.new_page(viewport={"width":402,"height":874})
        pg.on("pageerror", lambda e: print("PE", str(e)[:400]))
        for start,label in [(f"http://localhost:8081/user/{U}","profile"),("http://localhost:8081/","browse")]:
            for dx in [0,2,6,12]:
                await pg.goto(start)
                link=pg.get_by_role("link", name="mm", exact=True).filter(visible=True)
                await expect(link).to_be_visible(timeout=30000)
                await sloppy(pg, link, dx)
                try:
                    await expect(pg).to_have_url(re.compile("/item/"), timeout=3000); print(label, dx, "opened")
                except Exception: print(label, dx, "NOT opened")
        await b.close()
asyncio.run(main())
