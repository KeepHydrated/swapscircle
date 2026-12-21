"""Checks profile addresses: the old long link lands on /u/<username>, and an unknown name says so."""
import asyncio, json, re, time, base64
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright, expect

ME = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa"; PID = "ef492868-1334-439a-b613-8ad81fcb12d3"
def b64(o): return base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip("=")
exp = int(time.time()) + 36000
user = {"id": ME, "aud": "authenticated", "role": "authenticated", "email": "standin@example.invalid", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"}
token = f'{b64({"alg":"HS256","typ":"JWT"})}.{b64({"sub":ME,"exp":exp,"role":"authenticated","aud":"authenticated"})}.x'
session = {"access_token": token, "refresh_token": "r", "token_type": "bearer", "expires_in": 36000, "expires_at": exp, "user": user}
PROFILE = {"id": PID, "username": "maya_r", "name": "Maya", "avatar_url": None, "bio": None, "created_at": "2025-03-01T00:00:00Z", "location": None, "show_location": False, "vacation_mode": False}

async def rest(route):
    req = route.request; u = urlparse(req.url); q = parse_qs(u.query); table = u.path.rsplit("/", 1)[-1]
    one = "vnd.pgrst.object" in (req.headers.get("accept") or "")
    rows = []
    if table in ("public_profiles", "profiles"):
        if q.get("id") == [f"eq.{PID}"] or q.get("username") == ["eq.maya_r"]: rows = [PROFILE]
    if req.method == "HEAD": return await route.fulfill(status=200, headers={"content-range": "*/0"})
    if one: return await route.fulfill(status=200 if rows else 406, content_type="application/json", body=json.dumps(rows[0] if rows else {"code": "PGRST116", "message": "none", "details": "0 rows"}))
    await route.fulfill(status=200, content_type="application/json", headers={"content-range": "*/0"}, body=json.dumps(rows))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        ctx = await b.new_context(viewport={"width": 1280, "height": 1800})
        await ctx.add_init_script(f"localStorage.setItem('sb-halrrzkthzslqcgzsvcq-auth-token', {json.dumps(json.dumps(session))})")
        await ctx.route(re.compile(r"supabase\.co/rest/v1/"), rest)
        await ctx.route(re.compile(r"supabase\.co/auth/v1/"), lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(user)))
        await ctx.route(re.compile(r"supabase\.co/(functions|storage|realtime)/"), lambda r: r.fulfill(status=200, content_type="application/json", body="{}"))
        pg = await ctx.new_page()
        try:
            # the old long link moves to the short one
            await pg.goto(f"http://localhost:8080/other-person-profile?userId={PID}")
            await expect(pg).to_have_url("http://localhost:8080/u/maya_r")
            await expect(pg.get_by_text("maya_r").first).to_be_visible()
            # a short link that still carries the ID moves to the username too
            await pg.goto(f"http://localhost:8080/u/{PID}")
            await expect(pg).to_have_url("http://localhost:8080/u/maya_r")
            # nobody with that name
            await pg.goto("http://localhost:8080/u/nobody_here")
            await expect(pg.get_by_text("Profile not found")).to_be_visible()
            await pg.goto("http://localhost:8080/u/maya_r")
            await expect(pg.get_by_text("maya_r").first).to_be_visible()
            await pg.screenshot(path="/tmp/browser/profile-url/shot.png", clip={"x":0,"y":0,"width":1280,"height":700})
            print("OK")
        except Exception as e:
            print(e); print(pg.url); print((await pg.locator("body").aria_snapshot())[:1500])
        await b.close()
asyncio.run(main())
