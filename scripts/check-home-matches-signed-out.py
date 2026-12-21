import asyncio
from playwright.async_api import async_playwright, expect
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); pg=await b.new_page(viewport={"width":1280,"height":1800})
        await pg.goto("http://localhost:8080/")
        await expect(pg.get_by_text("Shop by category").first).to_be_visible()
        await expect(pg.get_by_text("Your Matches")).to_have_count(0)
        print("home ok")
        for url in ["/matches","/search"]:
            await pg.goto("http://localhost:8080"+url)
            c=pg.get_by_test_id("match-circle").first
            try:
                await expect(c).to_be_visible(timeout=8000)
            except Exception as e:
                print(url,"no circle"); continue
            r=await c.evaluate("""e=>{const d=e.firstElementChild.getBoundingClientRect();const card=e.parentElement;const img=card.querySelector('.aspect-square.relative, .flex-1.relative').getBoundingClientRect();return [img.right-d.right,img.bottom-d.bottom]}""")
            print(url,r)
        await pg.screenshot(path="s.png",clip={"x":0,"y":0,"width":1280,"height":700})
        await b.close()
asyncio.run(main())
