import asyncio, json
from playwright.async_api import async_playwright, expect
it=lambda i: {"id":f"777777{i:02d}-7777-4777-8777-777777777777","name":f"Thing {i}","imageUrl":None,"category":"Entertainment","condition":"Good","priceMin":50,"priceMax":100,"wants":[],"liked":False,"mine":False,"likeCount":0,"myItemId":None,"myItemName":None,"myItemImageUrl":None}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
# The page's scrolling element: the tallest one that has scrolled.
TOP="() => Math.max(0, ...[...document.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 50 && e.clientHeight > 300).map(e => e.scrollTop))"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844}); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/api/public/item-categories*",lambda r: J(r,{"categories":[],"subcategories":{}}))
        await pg.route("**/api/public/items?*",lambda r: J(r,{"items":[it(i) for i in range(30)],"nextOffset":None}))
        await pg.goto("http://localhost:8081/")
        await expect(pg.get_by_text("Thing 0",exact=True).filter(visible=True)).to_be_visible()
        await pg.mouse.move(195,400); await pg.mouse.wheel(0,1500)
        await pg.wait_for_function(f"({TOP})() > 800")
        # a second tap on the page's own icon puts the page back at the top
        await pg.get_by_role("tab",name="Browse",exact=True).filter(visible=True).click()
        # it appears at the top at once: no animated scroll passing through the middle
        assert await pg.evaluate(f"({TOP})()")==0
        await expect(pg.get_by_text("Thing 0",exact=True).filter(visible=True)).to_be_in_viewport()
        print("OK",errs); await b.close()
asyncio.run(main())
