"""Checks the admin users side popup: date at the far left, back-and-forth arrows."""
import asyncio
from playwright.async_api import async_playwright, expect

STUB = '''async () => {
    const source = await (await fetch('/src/main.tsx')).text();
    const version = source.match(/react-dom_client__oj_named\\.mjs\\?v=([0-9a-f]+)/)[1];
    const React = await import(`/@oj-deps/react__oj_named.mjs?v=${version}`);
    const {createRoot} = await import(`/@oj-deps/react-dom_client__oj_named.mjs?v=${version}`);
    const {MemoryRouter} = await import(`/@oj-deps/react-router-dom.mjs?v=${version}`);
    const {AuthContext} = await import('/src/context/AuthContext.tsx');
    const {supabase} = await import('/src/integrations/supabase/client.ts');
    const {default: AdminUsers} = await import('/src/pages/AdminUsers.tsx');
    const users = [
      {id:'u1', username:'gewesp', name:'Gew', email:'gewesp@gmail.com', avatar_url:null, created_at:'2026-07-27T10:00:00Z'},
      {id:'u2', username:'s126probe', name:'S', email:'s126probe@example.invalid', avatar_url:null, created_at:'2026-04-24T10:00:00Z'},
      {id:'u3', username:'Itamar', name:'Itamar', email:'i@x.co', avatar_url:null, created_at:'2026-03-17T10:00:00Z'}
    ];
    supabase.from = table => {
      let uid = null;
      const chain = {
        select: () => chain,
        eq: (c, v) => { if (table === 'profiles' && c === 'id') uid = v; return chain; },
        in: () => chain, order: () => chain, limit: () => chain,
        gte: () => chain, lte: () => chain, desc: () => chain, asc: () => chain,
        maybeSingle: () => Promise.resolve({data: uid ? users.find(u => u.id === uid) : null, error:null}),
        single: () => Promise.resolve({data: null, error:null}),
        then: resolve => Promise.resolve({
          data: table === 'user_roles' ? [{role:'admin'}] : (table === 'profiles' ? users : []),
          error: null
        }).then(resolve)
      };
      return chain;
    };
    const host = document.createElement('div');
    document.body.replaceChildren(host);
    createRoot(host).render(React.createElement(MemoryRouter, {initialEntries:['/admin?tab=users']},
      React.createElement(AuthContext.Provider, {value:{user:{id:'a', email:'nadiachibri@gmail.com'}, loading:false}},
        React.createElement(AdminUsers))));
}'''


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        await pg.goto('http://localhost:8080/', wait_until='domcontentloaded')
        await expect(pg.get_by_role('banner')).to_be_visible()
        await pg.evaluate(STUB)
        await pg.wait_for_timeout(1500)

        await pg.get_by_role('button', name='Open profile preview: gewesp').click()
        await pg.wait_for_timeout(1200)

        date = pg.locator('text=/^Joined /').last
        await expect(date).to_be_visible()
        assert await date.inner_text() == 'Joined Jul 27, 2026', await date.inner_text()

        info = await pg.evaluate('''() => {
          const el = [...document.querySelectorAll('p')].find(p => /^Joined /.test(p.textContent));
          const r = el.getBoundingClientRect();
          const sheet = el.closest('[role="dialog"]');
          const sr = sheet.getBoundingClientRect();
          const btns = [...sheet.querySelectorAll('button[aria-label="Previous user"], button[aria-label="Next user"]')];
          return {leftGap: Math.round(r.left - sr.left),
                  btns: btns.map(x => { const q = x.getBoundingClientRect();
                    return {label: x.getAttribute('aria-label'), clippedRight: q.right > window.innerWidth}; })};
        }''')
        print(info)
        assert info['leftGap'] < 60, info
        assert len(info['btns']) == 2, info
        assert all(not x['clippedRight'] for x in info['btns']), info

        await pg.get_by_role('button', name='Next user').click()
        await pg.wait_for_timeout(800)
        assert await date.inner_text() == 'Joined Apr 24, 2026', await date.inner_text()
        await pg.get_by_role('button', name='Previous user').click()
        await pg.wait_for_timeout(800)
        assert await date.inner_text() == 'Joined Jul 27, 2026', await date.inner_text()

        print('PASS: date at the far left, arrows move between users.')
        await b.close()


asyncio.run(main())
