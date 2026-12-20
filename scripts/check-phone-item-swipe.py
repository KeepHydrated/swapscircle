import asyncio, json
from playwright.async_api import async_playwright, expect
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True)
        ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True,is_mobile=True); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')"); pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def local(route):
            path=route.request.url.split("/api/public/",1)[1]
            r=await ctx.request.get("http://localhost:8080/api/public/"+path)
            await route.fulfill(status=r.status,content_type="application/json",body=await r.text())
        await pg.route("**/api/public/items**",local)
        await pg.route("**/api/public/item-categories*",local)
        items=(await (await ctx.request.get("http://localhost:8080/api/public/items")).json())["items"]
        n0,n1,n2=[i["name"] for i in items[:3]]
        det=await (await ctx.request.get(f"http://localhost:8080/api/public/items/{items[0]['id']}")).json()
        print("photos of first:",len(det["imageUrls"]))
        await pg.goto("http://localhost:8081")
        await expect(pg.get_by_test_id("like-heart")).to_have_count(30)
        head=lambda t: pg.get_by_role("heading",name=t,exact=True).filter(visible=True)
        btn=lambda n: pg.get_by_role("button",name=n,exact=True).filter(visible=True)
        try:
            await pg.get_by_role("link",name=n0,exact=True).first.tap()
            await expect(head(n0)).to_be_in_viewport()
            if len(det["imageUrls"])>1:
                await expect(pg.get_by_label(f"Photo 1 of {len(det['imageUrls'])}").first).to_be_visible()
                await btn("Next photo").first.tap()
                await expect(pg.get_by_role("img",name=f"Photo 2 of {len(det['imageUrls'])}")).to_be_visible()
                await btn("Previous photo").first.tap()
                await expect(pg.get_by_role("img",name=f"Photo 1 of {len(det['imageUrls'])}")).to_be_visible()
            await pg.screenshot(path="a.png")
            # swipe the page sideways to the next listing
            cdp=await ctx.new_cdp_session(pg)
            async def swipe(x0,x1,y=600):
                await cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":x0,"y":y}]})
                for i in range(1,11):
                    await cdp.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":x0+(x1-x0)*i/10,"y":y}]})
                await cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
            await swipe(340,40)
            await expect(head(n1)).to_be_in_viewport(); await expect(head(n0)).not_to_be_in_viewport()
            await expect(btn("More")).to_be_visible()
            await pg.screenshot(path="b.png")
            # Scroll the second listing down, swipe on and back: it starts at the top again.
            down="() => { const e=[...document.querySelectorAll('[data-testid=item-scroll]')].find(e => Math.abs(e.getBoundingClientRect().left) < 2); e.scrollTop = 150; return e.scrollTop; }"
            await pg.wait_for_function("() => [...document.querySelectorAll('[data-testid=item-scroll]')].some(e => Math.abs(e.getBoundingClientRect().left) < 2)")
            assert await pg.evaluate(down) > 0
            await swipe(340,40); await expect(head(n2)).to_be_in_viewport()
            await pg.wait_for_function("() => [...document.querySelectorAll('[data-testid=item-scroll]')].every(e => e.scrollTop === 0)")
            await swipe(40,340); await expect(head(n1)).to_be_in_viewport()
            await btn("Back").tap(); await expect(pg.get_by_test_id("like-heart")).to_have_count(30)
        except Exception:
            await pg.screenshot(path="x.png"); print((await pg.locator("body").aria_snapshot())[:1800]); raise
        print("OK",errs,[n0,n1,n2]); await b.close()
asyncio.run(main())
