import asyncio
from playwright.async_api import async_playwright, expect
STUB = "async () => {\n    const source = await (await fetch('/src/main.tsx')).text();\n    const version = source.match(/react-dom_client__oj_named\\.mjs\\?v=([0-9a-f]+)/)[1];\n    const React = await import(`/@oj-deps/react__oj_named.mjs?v=${version}`);\n    const {createRoot} = await import(`/@oj-deps/react-dom_client__oj_named.mjs?v=${version}`);\n    const {MemoryRouter} = await import(`/@oj-deps/react-router-dom.mjs?v=${version}`);\n    const {AuthContext} = await import('/src/context/AuthContext.tsx');\n    const {supabase} = await import('/src/integrations/supabase/client.ts');\n    const {default: AdminLayout} = await import('/src/components/admin/AdminLayout.tsx');\n    const users = [\n      {id:'u1', username:'gewesp', name:'Gew', email:'gewesp@gmail.com', avatar_url:null, created_at:'2026-07-27T10:00:00Z'},\n      {id:'u2', username:'s126probe', name:'S', email:'s126probe@example.invalid', avatar_url:null, created_at:'2026-04-24T10:00:00Z'},\n      {id:'u3', username:'Itamar', name:'Itamar', email:'i@x.co', avatar_url:null, created_at:'2026-03-17T10:00:00Z'}\n    ];\n    supabase.from = table => {\n      let uid = null;\n      const chain = {\n        select: () => chain,\n        eq: (c, v) => { if (table === 'profiles' && c === 'id') uid = v; return chain; },\n        in: () => chain, order: () => chain, limit: () => chain,\n        gte: () => chain, lte: () => chain, desc: () => chain, asc: () => chain,\n        maybeSingle: () => Promise.resolve({data: uid ? users.find(u => u.id === uid) : null, error:null}),\n        single: () => Promise.resolve({data: null, error:null}),\n        then: resolve => Promise.resolve({\n          data: table === 'user_roles' ? [{role:'admin'}] : (table === 'profiles' ? users : []),\n          error: null\n        }).then(resolve)\n      };\n      return chain;\n    };\n    const host = document.createElement('div');\n    document.body.replaceChildren(host);\n    createRoot(host).render(React.createElement(MemoryRouter, {initialEntries:['/admin?tab=users']},\n      React.createElement(AuthContext.Provider, {value:{user:{id:'a', email:'nadiachibri@gmail.com'}, loading:false}},\n        React.createElement(AdminLayout, {activeTab:'users', onTabChange:()=>{}},\n React.createElement('div', {'data-testid':'long-content', style:{height:'3000px'}}, 'Test users list')))));\n}"
async def main():
 async with async_playwright() as p:
  browser = await p.chromium.launch(headless=True)
  page = await browser.new_page(viewport={"width":1280,"height":1800})
  page.on('pageerror', lambda e: print('PAGEERROR', e))
  try:
   await page.goto('http://localhost:8080/', wait_until='domcontentloaded')
   await expect(page.get_by_role('banner')).to_be_visible()
   await page.evaluate(STUB)
   await expect(page.get_by_test_id('long-content')).to_be_visible()
   await page.evaluate("() => {const h=document.createElement('header');h.setAttribute('role','banner');h.style.cssText='position:fixed;top:0;left:0;width:100%;height:64px';h.textContent='Stationary header';document.body.append(h)}")
   pane = page.get_by_role('tabpanel')
   nav = page.get_by_role('tab', name='Users', exact=True)
   before = await nav.bounding_box()
   header = await page.get_by_role('banner').bounding_box()
   async def wheel_at(x,y):
    old = await pane.evaluate('(el)=>el.scrollTop')
    await page.mouse.move(x,y)
    await page.mouse.wheel(0,200)
    await expect(pane).to_have_js_property('scrollTop', old+200)
   await wheel_at(before['x']+20,before['y']+15)
   await wheel_at(5,300)
   await wheel_at(header['x']+10,header['y']+10)
   box = await pane.bounding_box()
   await wheel_at(box['x']+20,box['y']+20)
   assert await nav.bounding_box() == before
   assert await page.get_by_role('banner').bounding_box() == header
   print('PASS: sidebar, blank margin, header and content scroll the tab; navigation stays fixed')
   await pane.evaluate("el => {el.scrollTop=0; el.firstElementChild.style.height='100%'; el.firstElementChild.innerHTML='<div data-testid=inner style=\"height:200px;overflow-y:auto\"><div style=\"height:2000px\">Nested list</div></div>'}")
   await page.mouse.move(5,300)
   await page.mouse.wheel(0,200)
   await expect(page.get_by_test_id('inner')).to_have_js_property('scrollTop',200)
   await expect(pane).to_have_js_property('scrollTop',0)
   print('PASS: nested tab list receives scrolling from outside')
   await page.evaluate("() => {const d=document.createElement('div');d.setAttribute('role','dialog');d.dataset.state='open';document.body.append(d)}")
   await page.mouse.wheel(0,200)
   await page.evaluate('() => new Promise(requestAnimationFrame)')
   await expect(page.get_by_test_id('inner')).to_have_js_property('scrollTop',200)
   print('PASS: open popup prevents background scrolling')
  except Exception:
   print(await page.locator('body').aria_snapshot())
   raise
  await browser.close()
asyncio.run(main())
