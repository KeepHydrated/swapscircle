import asyncio, json, base64, time, os
from playwright.async_api import async_playwright, expect
UID="33333333-3333-4333-8333-333333333333"; IID="44444444-4444-4444-8444-444444444444"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
exp=int(time.time())+3600
jwt=f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":UID,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
sess={"access_token":jwt,"refresh_token":"r","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":{"id":UID,"aud":"authenticated","role":"authenticated","email":"t@example.com","app_metadata":{},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}}
PIC="https://picsum.photos/seed/a/300"
card={"id":IID,"name":"Old Lamp","imageUrl":PIC,"category":"Fashion","condition":"Good","priceMin":50,"priceMax":100,"wants":["Electronics"],"liked":False}
prof={"name":"nadia_h","username":"nadia_h","location":"78701","avatarUrl":None,"bio":None,"memberSince":2025,"tradesCompleted":2,"rating":None,"reviewCount":0,"items":[card]}
editable={"id":IID,"name":"Old Lamp","description":"Brass lamp","category":"Fashion","condition":"Good","priceRange":"$50-100","photoUrls":[PIC],"wantsCategories":["Electronics"],"wantsConditions":["Good","Fair"],"wantsPriceRanges":["$0-50"],"wantsDescription":"","subcategory":"","wantsSubcategories":{"Electronics":["TVs"]}}
J=lambda r,d,s=200: r.fulfill(status=s,content_type="application/json",body=json.dumps(d))
OTHER="55555555-5555-4555-8555-555555555555"
prof["items"]=[{**card,"mine":True},{**card,"id":OTHER,"name":"Not Mine","mine":False}]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True); ctx=await b.new_context(viewport={"width":390,"height":844}); await ctx.add_init_script("localStorage.setItem('item-intro-seen','1')")
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(sess))})")
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/api/public/me/profile*",lambda r: J(r,prof))
        await pg.route("**/auth/v1/**",lambda r: J(r,sess["user"]))
        await pg.goto("http://localhost:8081/profile")
        btn=lambda n: pg.get_by_role("button",name=n,exact=True).filter(visible=True)
        await expect(pg.get_by_text("Old Lamp",exact=True).filter(visible=True)).to_be_visible()
        await expect(btn("Like Not Mine, 0 likes")).to_be_visible()
        await expect(pg.get_by_role("button",name="Like Old Lamp")).to_have_count(0)
        await pg.screenshot(path="a.png",clip={"x":0,"y":0,"width":390,"height":520})
        # real backend: a signed-out visitor gets mine=false and the new field is present
        r=await ctx.request.get("http://localhost:8080/api/public/items"); it=(await r.json())["items"][0]
        print("OK",errs,it.get("mine"),it.get("liked"))
        await b.close()
asyncio.run(main())
