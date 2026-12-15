import asyncio
from playwright.async_api import async_playwright, expect
STUB = "async () => {\n    const source = await (await fetch('/src/main.tsx')).text();\n    const version = source.match(/react-dom_client__oj_named\\.mjs\\?v=([0-9a-f]+)/)[1];\n    const React = await import(`/@oj-deps/react__oj_named.mjs?v=${version}`);\n    const {createRoot} = await import(`/@oj-deps/react-dom_client__oj_named.mjs?v=${version}`);\n    const {MemoryRouter} = await import(`/@oj-deps/react-router-dom.mjs?v=${version}`);\n    const {AuthContext} = await import('/src/context/AuthContext.tsx');\n    const {supabase} = await import('/src/integrations/supabase/client.ts');\n    const {default: AdminReports} = await import('/src/pages/AdminReports.tsx');\n    const {default: AdminLayout} = await import('/src/components/admin/AdminLayout.tsx');\n    const users = [\n      {id:'u1', username:'gewesp', name:'Gew', email:'gewesp@gmail.com', avatar_url:null, created_at:'2026-07-27T10:00:00Z'},\n      {id:'u2', username:'s126probe', name:'S', email:'s126probe@example.invalid', avatar_url:null, created_at:'2026-04-24T10:00:00Z'},\n      {id:'u3', username:'Itamar', name:'Itamar', email:'i@x.co', avatar_url:null, created_at:'2026-03-17T10:00:00Z'}\n    ];\n    supabase.from = table => {\n      let uid = null;\n      const chain = {\n        select: () => chain,\n        eq: (c, v) => { if (table === 'profiles' && c === 'id') uid = v; return chain; },\n        in: () => chain, order: () => chain, limit: () => chain,\n        gte: () => chain, lte: () => chain, desc: () => chain, asc: () => chain,\n        maybeSingle: () => Promise.resolve({data: uid ? users.find(u => u.id === uid) : null, error:null}),\n        single: () => Promise.resolve({data: null, error:null}),\n        then: resolve => Promise.resolve({\n          data: table === 'user_roles' ? [{role:'admin'}] : (table === 'profiles' ? users : table === 'reports' ? Array.from({length:60},(_,i)=>({id:'r'+i,reporter_id:'u1',reported_user_id:'u2',type:'spam',message:'Report '+i,status:i<30?'open':'resolved',created_at:'2026-12-14T10:00:00Z',updated_at:'2026-12-14T10:00:00Z'})) : []),\n          error: null\n        }).then(resolve)\n      };\n      return chain;\n    };\n    const Fixture = () => {\n      const [activeTab, onTabChange] = React.useState('users');\n      return React.createElement(AdminLayout, {activeTab, onTabChange},\n        activeTab === 'reports' ? React.createElement(AdminReports) : React.createElement('div', null, 'Other tab'));\n    };\n    const host = document.createElement('div');\n    document.body.replaceChildren(host);\n    createRoot(host).render(React.createElement(MemoryRouter, {initialEntries:['/admin?tab=users']},\n      React.createElement(AuthContext.Provider, {value:{user:{id:'a', email:'nadiachibri@gmail.com'}, loading:false}},\n        React.createElement(Fixture))));\n}"
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  page=await browser.new_page(viewport={"width":1140,"height":672})
  page.on('pageerror',lambda e:print('PAGEERROR',e))
  try:
   await page.goto('http://localhost:8080/',wait_until='domcontentloaded')
   await expect(page.get_by_role('banner')).to_be_visible()
   await page.evaluate(STUB)
   tab=page.get_by_role('tab',name='Reports',exact=True)
   await tab.click()
   await expect(page.get_by_role('button',name='Open report',exact=True)).to_have_count(34)
   outer=page.get_by_role('tabpanel',name='Reports',exact=True)
   inner=page.get_by_role('tabpanel',name='Open Reports (34)',exact=True)
   print('scrollers',await outer.evaluate("e=>[e,...e.querySelectorAll('*')].filter(x=>/auto|scroll/.test(getComputedStyle(x).overflowY)).map(x=>({role:x.getAttribute('role'),h:x.clientHeight,s:x.scrollHeight,w:x.clientWidth}))"))
   await inner.evaluate('e=>e.scrollTop=0')
   tabs=page.get_by_role('tab',name='Open Reports (34)',exact=True)
   before=await tabs.bounding_box()
   await tab.click()
   await page.keyboard.press('Space')
   await expect(inner).not_to_have_js_property('scrollTop',0)
   await expect(outer).to_have_js_property('scrollTop',0)
   assert await tabs.bounding_box()==before
   await page.keyboard.press('Shift+Space')
   await expect(inner).to_have_js_property('scrollTop',0)
   # Safari-style click without focus: body receives Space.
   await tab.click()
   await tab.evaluate('e=>e.blur()')
   await page.keyboard.press('Space')
   await expect(inner).not_to_have_js_property('scrollTop',0)
   await expect(outer).to_have_js_property('scrollTop',0)
   assert await tabs.bounding_box()==before
   await inner.evaluate('e=>e.scrollTop=0')
   await tabs.click()
   await page.keyboard.press('Space')
   await expect(inner).not_to_have_js_property('scrollTop',0)
   await expect(outer).to_have_js_property('scrollTop',0)
   await inner.evaluate('e=>e.scrollTop=0')
   await page.mouse.move(5,300)
   await page.mouse.wheel(0,200)
   await expect(inner).not_to_have_js_property('scrollTop',0)
   await expect(outer).to_have_js_property('scrollTop',0)
   resolved=page.get_by_role('tab',name='Resolved (30)',exact=True)
   await resolved.click()
   resolvedPane=page.get_by_role('tabpanel',name='Resolved (30)',exact=True)
   await resolvedPane.evaluate('e=>e.scrollTop=0')
   await page.keyboard.press('Space')
   await expect(resolvedPane).not_to_have_js_property('scrollTop',0)
   await page.keyboard.press('Shift+Space')
   await expect(resolvedPane).to_have_js_property('scrollTop',0)
   print('PASS: actual Reports list scrolls with Space, Shift+Space and wheel outside; tabs remain fixed')
  except Exception:
   print(await page.locator('body').aria_snapshot());raise
  await browser.close()
asyncio.run(main())
