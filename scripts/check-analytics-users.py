import asyncio
from playwright.async_api import async_playwright, expect


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page()
        try:
            await page.goto("http://localhost:8080/", wait_until="domcontentloaded")
            await expect(page.get_by_role("banner")).to_be_visible()
            await page.evaluate(
                """async () => {
                  const source = await (await fetch('/src/main.tsx')).text();
                  const version = source.match(/react-dom_client__oj_named\\.mjs\\?v=([0-9a-f]+)/)[1];
                  const React = await import(`/@oj-deps/react__oj_named.mjs?v=${version}`);
                  const {createRoot} = await import(`/@oj-deps/react-dom_client__oj_named.mjs?v=${version}`);
                  const {MemoryRouter} = await import(`/@oj-deps/react-router-dom.mjs?v=${version}`);
                  const {supabase} = await import('/src/integrations/supabase/client.ts');
                  const {default: Analytics} = await import('/src/pages/Analytics.tsx');
                  const users = [
                    {id:'user-3', username:'Newest Member', avatar_url:null, created_at:'2026-12-14T12:00:00Z', city:null, state:null, location:null},
                    {id:'user-2', username:'Middle Member', avatar_url:null, created_at:'2026-06-10T12:00:00Z', city:null, state:null, location:null},
                    {id:'user-1', username:'First Member', avatar_url:null, created_at:'2025-01-05T12:00:00Z', city:null, state:null, location:null}
                  ];
                  supabase.from = table => {
                    const query = {select: ''};
                    const chain = {
                      select: (columns, options) => {query.select = columns; query.options = options; return chain;},
                      eq: () => chain, in: () => chain, order: () => chain, gte: () => chain,
                      lt: () => chain, limit: () => chain,
                      then: resolve => {
                        const isUserList = table === 'profiles' && query.select.startsWith('id, username, avatar_url');
                        const result = isUserList
                          ? {data:users, error:null}
                          : {data:[], count:table === 'profiles' && query.options?.head ? users.length : 0, error:null};
                        return Promise.resolve(result).then(resolve);
                      }
                    };
                    return chain;
                  };
                  const host = document.createElement('div');
                  document.body.replaceChildren(host);
                  createRoot(host).render(React.createElement(MemoryRouter, null, React.createElement(Analytics)));
                }"""
            )
            await expect(page.get_by_role("tab", name="Overview", exact=True)).to_be_visible()
            await page.get_by_role("tab", name="Users", exact=True).click()
            rows = page.locator("button").filter(has_text="Joined")
            await expect(rows).to_have_count(3)
            text = await rows.all_inner_texts()
            assert "Newest Member" in text[0] and "Joined Dec 14, 2026" in text[0], text
            assert "Middle Member" in text[1] and "Joined Jun 10, 2026" in text[1], text
            assert "First Member" in text[2] and "Joined Jan 5, 2025" in text[2], text
            print("PASS: Analytics Users tab lists every member newest to oldest with join dates.")
        except Exception:
            print(await page.locator("body").aria_snapshot())
            raise
        finally:
            await browser.close()


asyncio.run(main())
