"""Checks the admin Users list shows each person's location at the far right, and that the side panel lists
every item of the person, including one in a trade with the admin's own account, in front of the panel."""
import asyncio, json, re, time, base64
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright, expect

ME = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa"; PID = "ef492868-1334-439a-b613-8ad81fcb12d3"
def b64(o): return base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip("=")
exp = int(time.time()) + 36000
user = {"id": ME, "aud": "authenticated", "role": "authenticated", "email": "standin@example.invalid", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"}
token = f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":ME,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
session = {"access_token": token, "refresh_token": "r", "token_type": "bearer", "expires_in": 36000, "expires_at": exp, "user": user}
USERS = [
  {"id": PID, "username": "gewesp", "name": "Gew", "email": "gewesp@gmail.com", "avatar_url": None, "created_at": "2026-07-27T10:00:00Z", "location": "Austin, TX", "city": None, "state": None, "country": None},
  {"id": "bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb", "username": "itamar", "name": "Itamar", "email": "i@x.co", "avatar_url": None, "created_at": "2026-03-17T10:00:00Z", "location": None, "city": "Miami", "state": "FL", "country": None},
  {"id": "cccccccc-3333-4333-8333-cccccccccccc", "username": "rafe", "name": "Rafe", "email": "r@x.co", "avatar_url": None, "created_at": "2026-01-17T10:00:00Z", "location": None, "city": None, "state": None, "country": None},
]

async def rest(route):
    req = route.request; u = urlparse(req.url); table = u.path.rsplit("/", 1)[-1]
    one = "vnd.pgrst.object" in (req.headers.get("accept") or "")
    if "/rpc/" in u.path: return await route.fulfill(status=200, content_type="application/json", body="true")
    q = parse_qs(u.query)
    if table == "profiles" and "id" in q: rows = [x for x in USERS if q["id"] == [f"eq.{x['id']}"]] or [{**USERS[2], "id": ME, "username": "standin"}]
    elif table == "items": rows = [{"id": "dddddddd-4444-4444-8444-dddddddddddd", "user_id": PID, "name": "Blue lamp", "description": "A lamp", "image_url": None, "image_urls": [], "category": "Home", "condition": "Good", "tags": [], "status": "published", "is_available": True, "is_hidden": False, "created_at": "2026-07-28T10:00:00Z", "updated_at": "2026-07-28T10:00:00Z", "price_range_min": 0, "price_range_max": 50, "looking_for_categories": [], "looking_for_conditions": [], "looking_for_price_ranges": [], "looking_for_description": None, "has_been_edited": False}]
    # the person's item is in a pending trade with the admin's own account; the admin panel still lists it
    elif table == "trade_conversations": rows = [{"id": "eeeeeeee-5555-4555-8555-eeeeeeeeeeee", "status": "pending", "requester_id": PID, "owner_id": ME, "requester_item_id": "dddddddd-4444-4444-8444-dddddddddddd", "requester_item_ids": ["dddddddd-4444-4444-8444-dddddddddddd"], "owner_item_id": None, "owner_item_ids": [], "created_at": "2026-07-29T10:00:00Z", "updated_at": "2026-07-29T10:00:00Z"}]
    # the third person wrote no location, so the list shows the approximate place of their connection
    elif table == "member_approx_locations": rows = [{"user_id": "cccccccc-3333-4333-8333-cccccccccccc", "city": "Denver", "region": "CO", "country": "US"}]
    else: rows = USERS if table == "profiles" else [{"role": "admin"}] if table == "user_roles" else []
    if req.method == "HEAD": return await route.fulfill(status=200, headers={"content-range": "*/0"})
    await route.fulfill(status=200, content_type="application/json", headers={"content-range": "*/0"}, body=json.dumps(rows[0] if one and rows else rows))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        ctx = await b.new_context(viewport={"width": 1280, "height": 1800})
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(session))})")
        await ctx.route(re.compile(r"supabase\.co/rest/v1/"), rest)
        await ctx.route(re.compile(r"supabase\.co/auth/v1/"), lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(user)))
        await ctx.route(re.compile(r"supabase\.co/(functions|storage|realtime)/"), lambda r: r.fulfill(status=200, content_type="application/json", body="{}"))
        pg = await ctx.new_page(); pg.on("pageerror", lambda e: print("PAGEERROR", str(e)[:300]))
        try:
            # an old tab link opens its tab and the address is tidied to plain /admin; switching tabs keeps it that way
            await pg.goto("http://localhost:8080/admin?tab=items")
            await expect(pg).to_have_url("http://localhost:8080/admin")
            await expect(pg.get_by_role("tab", name="Items", exact=True).filter(visible=True).first).to_have_attribute("aria-selected", "true")
            await pg.get_by_role("tab", name="Users", exact=True).filter(visible=True).first.click()
            await expect(pg).to_have_url("http://localhost:8080/admin")
            locs = pg.get_by_test_id("user-location")
            # written location, or city and state; nothing for people who gave none
            await expect(locs).to_have_text(["Austin, TX", "Miami, FL", "Near Denver, CO, US"])
            box = await locs.first.bounding_box(); assert box["x"] + box["width"] > 900, box
            await pg.screenshot(path="/tmp/browser/users-loc.png", clip={"x":0,"y":0,"width":1280,"height":600})
            print("LOCATIONS OK")
            # an item opened from the side panel's profile sits in front of the panel
            await pg.get_by_role("button", name="Open profile preview: gewesp").click()
            await expect(pg.get_by_role("link", name="Open profile page")).to_have_attribute("href", f"/u/{PID}")
            card = pg.get_by_role("dialog").get_by_text("Blue lamp").first
            await card.click()
            title = pg.get_by_role("dialog").filter(has=pg.get_by_role("heading", name="Blue lamp")).last
            await expect(title).to_be_visible()
            top = await pg.get_by_role("button", name="More options").evaluate("""b => { const r=b.getBoundingClientRect(); const el=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2); return !!el && (b.contains(el)||el.contains(b)); }""")
            assert top, "item popup is behind the side panel"
            await pg.screenshot(path="/tmp/browser/users-item.png", clip={"x":0,"y":0,"width":1280,"height":900})
            # the diagonal arrow replaces the admin page with the person's profile, in the same tab
            await pg.keyboard.press("Escape")
            await pg.get_by_role("link", name="Open profile page").click()
            await expect(pg).to_have_url(re.compile(r"/u/"))
            assert len(ctx.pages) == 1, "profile opened in a new tab"
            # on the profile page the item in a trade with the viewer still shows, marked, with a chat button to that trade
            await expect(pg.get_by_role("heading", name="Blue lamp")).to_be_visible()
            await expect(pg.get_by_text("In a trade with you", exact=True)).to_be_visible()
            await expect(pg.get_by_test_id("in-trade-chat")).to_have_attribute("href", "/messages?conversation=eeeeeeee-5555-4555-8555-eeeeeeeeeeee")
            await expect(pg.get_by_role("button", name=re.compile("Suggest trade|Accept trade"))).to_have_count(0)
            await pg.screenshot(path="/tmp/browser/profile-in-trade.png", clip={"x":0,"y":0,"width":1280,"height":700})
            # counts sit on their own line, number first, and followers still open their list
            await expect(pg.get_by_test_id("profile-counts")).to_contain_text("0 trades")
            await pg.screenshot(path="/tmp/browser/profile-counts.png", clip={"x":0,"y":60,"width":1280,"height":240})
            # reviews open in a side panel from the rating beside the name; there is no Reviews tab
            await expect(pg.get_by_role("tab", name="Reviews")).to_have_count(0)
            await pg.get_by_test_id("profile-rating").click()
            await expect(pg.get_by_test_id("reviews-list")).to_contain_text("No reviews yet")
            await pg.screenshot(path="/tmp/browser/profile-reviews.png", clip={"x":0,"y":0,"width":1280,"height":700})
            print("OK")
        except Exception as e:
            print(e); print(pg.url); print((await pg.locator("body").aria_snapshot())[:1500])
        await b.close()
asyncio.run(main())
