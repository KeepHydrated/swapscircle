import asyncio
from playwright.async_api import async_playwright, expect
STUB = "async () => {\n    const source = await (await fetch('/src/main.tsx')).text();\n    const version = source.match(/react-dom_client__oj_named\\.mjs\\?v=([0-9a-f]+)/)[1];\n    const React = await import(`/@oj-deps/react__oj_named.mjs?v=${version}`);\n    const {createRoot} = await import(`/@oj-deps/react-dom_client__oj_named.mjs?v=${version}`);\n    const {MemoryRouter} = await import(`/@oj-deps/react-router-dom.mjs?v=${version}`);\n    const {AuthContext} = await import('/src/context/AuthContext.tsx');\n    const {supabase} = await import('/src/integrations/supabase/client.ts');\n    const {default: AdminLayout} = await import('/src/components/admin/AdminLayout.tsx');\n    const users = [\n      {id:'u1', username:'gewesp', name:'Gew', email:'gewesp@gmail.com', avatar_url:null, created_at:'2026-07-27T10:00:00Z'},\n      {id:'u2', username:'s126probe', name:'S', email:'s126probe@example.invalid', avatar_url:null, created_at:'2026-04-24T10:00:00Z'},\n      {id:'u3', username:'Itamar', name:'Itamar', email:'i@x.co', avatar_url:null, created_at:'2026-03-17T10:00:00Z'}\n    ];\n    supabase.from = table => {\n      let uid = null;\n      const chain = {\n        select: () => chain,\n        eq: (c, v) => { if (table === 'profiles' && c === 'id') uid = v; return chain; },\n        in: () => chain, order: () => chain, limit: () => chain,\n        gte: () => chain, lte: () => chain, desc: () => chain, asc: () => chain,\n        maybeSingle: () => Promise.resolve({data: uid ? users.find(u => u.id === uid) : null, error:null}),\n        single: () => Promise.resolve({data: null, error:null}),\n        then: resolve => Promise.resolve({\n          data: table === 'user_roles' ? [{role:'admin'}] : (table === 'profiles' ? users : []),\n          error: null\n        }).then(resolve)\n      };\n      return chain;\n    };\n    const Fixture = () => {\n      const [activeTab, onTabChange] = React.useState('users');\n      return React.createElement(AdminLayout, {activeTab, onTabChange},\n        React.createElement('div', {'data-testid':'long-content', style:{height:'6000px'}},\n          React.createElement('input', {'aria-label':'Test search'}), 'Test content'));\n    };\n    const host = document.createElement('div');\n    document.body.replaceChildren(host);\n    createRoot(host).render(React.createElement(MemoryRouter, {initialEntries:['/admin?tab=users']},\n      React.createElement(AuthContext.Provider, {value:{user:{id:'a', email:'nadiachibri@gmail.com'}, loading:false}},\n        React.createElement(Fixture))));\n}"
async def main():
 async with async_playwright() as p:
  browser = await p.chromium.launch(headless=True)
  page = await browser.new_page(viewport={"width":1280,"height":1800})
  page.on('pageerror', lambda e: print('PAGEERROR:', e))
  try:
   await page.goto('http://localhost:8080/', wait_until='domcontentloaded')
   await expect(page.get_by_role('banner')).to_be_visible()
   await page.evaluate(STUB)
   await expect(page.get_by_test_id('long-content')).to_be_visible()
   for name in ['Users','Reports','Analytics','Support']:
    tab = page.get_by_role('tab', name=name, exact=True)
    await tab.click()
    await expect(tab).to_be_focused()
    pane = page.get_by_role('tabpanel', name=name, exact=True)
    await expect(pane).to_be_visible()
    await pane.evaluate('(el)=>el.scrollTop=0')
    box = await tab.bounding_box()
    height = await pane.evaluate('(el)=>el.clientHeight')
    await page.keyboard.press('Space')
    await expect(pane).to_have_js_property('scrollTop', round(height*0.9))
    await expect(tab).to_have_attribute('data-state','active')
    await page.keyboard.press('Shift+Space')
    await expect(pane).to_have_js_property('scrollTop',0)
    assert await tab.bounding_box() == box
    print('PASS:',name,'Space scrolls down, Shift+Space up; tab stays fixed')
   await page.get_by_label('Test search').fill('a')
   await page.keyboard.press('Space')
   await expect(page.get_by_label('Test search')).to_have_value('a ')
   await expect(pane).to_have_js_property('scrollTop',0)
   await tab.click()
   await pane.evaluate("el => {el.firstElementChild.style.height='100%';el.firstElementChild.innerHTML='<div data-testid=inner style=\"height:200px;overflow-y:auto\"><div style=\"height:2000px\">Nested list</div></div>'}")
   await page.keyboard.press('Space')
   await expect(page.get_by_test_id('inner')).to_have_js_property('scrollTop',180)
   await expect(pane).to_have_js_property('scrollTop',0)
   await page.evaluate("() => {const d=document.createElement('div');d.setAttribute('role','dialog');d.dataset.state='open';document.body.append(d)}")
   await page.keyboard.press('Space')
   await expect(page.get_by_test_id('inner')).to_have_js_property('scrollTop',180)
   print('PASS: nested list scrolls; text inputs and open popups keep native behavior')
  except Exception:
   print(await page.locator('body').aria_snapshot())
   raise
  await browser.close()
asyncio.run(main())
