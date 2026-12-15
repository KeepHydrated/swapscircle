import asyncio
from playwright.async_api import async_playwright, expect

async def main():
 async with async_playwright() as p:
  browser = await p.chromium.launch(headless=True)
  page = await browser.new_page(viewport={"width":1280,"height":1800})
  try:
   await page.goto('http://localhost:8080/', wait_until='domcontentloaded')
   await expect(page.get_by_role('banner')).to_be_visible()
   await page.evaluate('''async () => {
    const source = await (await fetch('/src/main.tsx')).text();
    const version = source.match(/react-dom_client__oj_named\\.mjs\\?v=([0-9a-f]+)/)[1];
    const React = await import(`/@oj-deps/react__oj_named.mjs?v=${version}`);
    const {createRoot} = await import(`/@oj-deps/react-dom_client__oj_named.mjs?v=${version}`);
    const {MemoryRouter} = await import(`/@oj-deps/react-router-dom.mjs?v=${version}`);
    const {AuthContext} = await import('/src/context/AuthContext.tsx');
    const {supabase} = await import('/src/integrations/supabase/client.ts');
    const {default: AdminReports} = await import('/src/pages/AdminReports.tsx');
    window.sampleWrites = [];
    supabase.from = table => {
      const chain = {
        select: () => chain, eq: () => chain, in: () => chain, order: () => chain,
        update: data => {window.sampleWrites.push(data); return chain;},
        delete: () => {window.sampleWrites.push('delete'); return chain;},
        then: resolve => Promise.resolve({data:table === 'user_roles' ? [{role:'admin'}] : [],error:null}).then(resolve)
      }; return chain;
    };
    supabase.rpc = async name => {window.sampleWrites.push(name); return {data:null,error:null};};
    const host = document.createElement('div'); document.body.replaceChildren(host);
    createRoot(host).render(React.createElement(MemoryRouter, null,
      React.createElement(AuthContext.Provider, {value:{user:{id:'test-admin'}, loading:false}},
        React.createElement(AdminReports))));
   }''')
   await expect(page.get_by_role('button',name='Open report',exact=True)).to_have_count(4)
   await expect(page.get_by_text('Sample',exact=True)).to_have_count(4)
   await page.get_by_role('button',name='Open report',exact=True).first.click()
   await expect(page.get_by_text('This sample profile repeatedly posts the same promotional message in trade chats.',exact=True).first).to_be_visible()
   await page.get_by_role('button',name='Next report',exact=True).click()
   await expect(page.get_by_text('This sample trader asks for payment outside SwapsCircle before agreeing to a swap.',exact=True).first).to_be_visible()
   await page.get_by_role('button',name='Accept',exact=True).click()
   await expect(page.get_by_text('Accept this sample report? This is a practice action only; no real users or listings will be affected.',exact=True)).to_be_visible()
   await page.get_by_role('button',name='Accept Report',exact=True).click()
   await expect(page.get_by_role('tab',name='Open Reports (3)',exact=True)).to_be_visible()
   await page.get_by_role('button',name='Open report',exact=True).first.click()
   await page.get_by_role('button',name='Dismiss',exact=True).click()
   await expect(page.get_by_role('alertdialog',name='Dismiss Report',exact=True)).to_be_visible()
   await page.mouse.click(10, 10)
   await expect(page.get_by_role('alertdialog',name='Dismiss Report',exact=True)).to_have_count(0)
   await expect(page.get_by_role('dialog',name='Report details',exact=True)).to_be_visible()
   await expect(page.get_by_role('tab',name='Open Reports (3)',exact=True,include_hidden=True)).to_have_count(1)
   assert await page.evaluate('window.sampleWrites.length') == 0
   await page.get_by_role('button',name='Dismiss',exact=True).click()
   await page.get_by_role('button',name='Dismiss Report',exact=True).click()
   await expect(page.get_by_role('tab',name='Open Reports (2)',exact=True)).to_be_visible()
   await page.get_by_role('tab',name='Resolved (2)',exact=True).click()
   await expect(page.get_by_role('button',name='Open report',exact=True)).to_have_count(2)
   assert await page.evaluate('window.sampleWrites.length') == 0, 'Practice action attempted a real write'
   print('PASS: four labeled samples, next arrow, accept and dismiss resolve locally with zero real writes.')
  except Exception:
   print(await page.locator('body').aria_snapshot())
   raise
  finally:
   await browser.close()
asyncio.run(main())
