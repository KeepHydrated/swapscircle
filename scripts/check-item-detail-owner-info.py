import asyncio
from playwright.async_api import async_playwright, expect
STUB=r'''async ({sample}) => {
 const source=await (await fetch('/src/main.tsx')).text();
 const version=source.match(/react-dom_client__oj_named\.mjs\?v=([0-9a-f]+)/)[1];
 const React=await import(`/@oj-deps/react__oj_named.mjs?v=${version}`);
 const {createRoot}=await import(`/@oj-deps/react-dom_client__oj_named.mjs?v=${version}`);
 const {MemoryRouter,Routes,Route}=await import(`/@oj-deps/react-router-dom.mjs?v=${version}`);
 const {QueryClient,QueryClientProvider}=await import(`/@oj-deps/tanstack_react-query.mjs?v=${version}`);
 const {AuthContext}=await import('/src/context/AuthContext.tsx');
 const {supabase}=await import('/src/integrations/supabase/client.ts');
 const {default:ItemDetails}=await import('/src/pages/ItemDetails.tsx');
 const ownerId='11111111-1111-4111-8111-111111111111';
 const item={id:sample?'rec-sample-2':'22222222-2222-4222-8222-222222222222',name:'Antique Desk Lamp',description:'Vintage brass desk lamp',image_urls:[],category:'Home',condition:'Good',price_range_min:50,price_range_max:120,user_id:ownerId};
 const owner={name:'Trader',username:sample?'Sample trader':'Real trader',avatar_url:'',created_at:'2026-03-17T00:00:00Z',rating:0,tradesCompleted:0};
 window.ownerReads=[];
 supabase.from=table=>{window.ownerReads.push(table);const result={data:table==='items'?item:table==='public_profiles'?owner:table==='reviews'?[{rating:4},{rating:5}]:[],count:table==='trade_conversations'?3:0,error:null}; const chain={select:()=>chain,eq:()=>chain,or:()=>chain,maybeSingle:()=>Promise.resolve(result),then:resolve=>Promise.resolve(result).then(resolve)};return chain;};
 const host=document.createElement('div');document.body.replaceChildren(host);
 createRoot(host).render(React.createElement(QueryClientProvider,{client:new QueryClient({defaultOptions:{queries:{retry:false}}})},React.createElement(MemoryRouter,{initialEntries:[{pathname:'/item/'+item.id,state:sample?{sampleItem:item,sampleOwnerProfile:owner}:undefined}]},React.createElement(AuthContext.Provider,{value:{user:null,loading:false,supabaseConfigured:true}},React.createElement(Routes,null,React.createElement(Route,{path:'/item/:itemId',element:React.createElement(ItemDetails)}),React.createElement(Route,{path:'/other-person-profile',element:React.createElement('p',null,'Owner profile opened')}))))));
}'''
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  page=await browser.new_page(viewport={'width':1140,'height':672})
  page.on('pageerror',lambda e:print('PAGEERROR',e))
  try:
   for sample in [True,False]:
    await page.goto('http://localhost:8080/',wait_until='domcontentloaded')
    await expect(page.get_by_role('banner')).to_be_visible()
    await page.evaluate(STUB,{'sample':sample})
    strip=page.get_by_role('region',name='Item owner',exact=True)
    await expect(strip).to_be_visible()
    await expect(strip.get_by_role('button',name='Sample trader' if sample else 'Real trader',exact=True)).to_be_visible()
    await expect(strip.get_by_text('Since 2026',exact=True)).to_be_visible()
    await expect(strip.get_by_text('No reviews' if sample else '4.5',exact=True)).to_be_visible()
    await expect(strip.get_by_text('0 trades completed' if sample else '3 trades completed',exact=True)).to_be_visible()
    await strip.scroll_into_view_if_needed()
    await strip.screenshot(path='/tmp/browser/item-owner/'+('sample' if sample else 'real')+'.png')
    if sample: assert 'public_profiles' not in await page.evaluate('window.ownerReads')
    await page.set_viewport_size({'width':390,'height':844})
    await expect(strip).to_be_visible()
    assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
    await strip.screenshot(path='/tmp/browser/item-owner/mobile.png')
    await strip.get_by_role('button',name="View item owner's profile",exact=True).click()
    await expect(page.get_by_text('Owner profile opened',exact=True)).to_be_visible()
    await page.set_viewport_size({'width':1140,'height':672})
    print('PASS', 'sample retains popup owner' if sample else 'real uses actual public owner, reviews and completed trades', 'desktop/mobile and profile click')
  except Exception:
   print(await page.locator('body').aria_snapshot());raise
  await browser.close()
asyncio.run(main())
