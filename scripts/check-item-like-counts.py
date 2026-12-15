import asyncio
from playwright.async_api import async_playwright, expect
STUB=r'''async () => {
 const src=await (await fetch('/src/main.tsx')).text();
 const version=src.match(/react-dom_client__oj_named\.mjs\?v=([0-9a-f]+)/)[1];
 const React=await import(`/@oj-deps/react__oj_named.mjs?v=${version}`);
 const {createRoot}=await import(`/@oj-deps/react-dom_client__oj_named.mjs?v=${version}`);
 const {MemoryRouter}=await import(`/@oj-deps/react-router-dom.mjs?v=${version}`);
 const {QueryClient,QueryClientProvider}=await import(`/@oj-deps/tanstack_react-query.mjs?v=${version}`);
 const {AuthContext}=await import('/src/context/AuthContext.tsx');
 const {supabase}=await import('/src/integrations/supabase/client.ts');
 const {default:ItemCard}=await import('/src/components/items/ItemCard.tsx');
 const {default:ExploreItemModal}=await import('/src/components/items/ExploreItemModal.tsx');
 const {refreshItemLikeCounts}=await import('/src/lib/itemLikeCounts.ts');
 const ids=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333'];
 window.counts={[ids[0]]:2,[ids[1]]:0,[ids[2]]:127};window.countCalls=[];window.liked=false;
 const user={id:'44444444-4444-4444-8444-444444444444'};
 const image='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#d9e1ed"/></svg>');
 const items=ids.map((id,i)=>({id,name:['Lamp','Chair','Camera'][i],image,image_url:image,image_urls:[image],user_id:'55555555-5555-4555-8555-555555555555',category:'Home',condition:'Good',price_range_min:20,price_range_max:50}));
 supabase.auth.getUser=async()=>({data:{user},error:null});
 supabase.rpc=async(name,args)=>{
  if(name==='get_item_like_counts') {window.countCalls.push(args.item_ids);return {data:args.item_ids.filter(id=>window.counts[id]>0).map(id=>({item_id:id,like_count:window.counts[id]})),error:null};}
  return {data:[],error:null};
 };
 supabase.from=table=>{let id=ids[0],mutation=null;const chain={select:()=>chain,eq:(k,v)=>{if(k==='id'||k==='item_id')id=v;return chain},or:()=>chain,in:()=>chain,order:()=>chain,limit:()=>chain,
 delete:()=>{mutation='delete';return chain},insert:row=>{mutation='insert';id=row.item_id;return chain},
 maybeSingle:()=>Promise.resolve({data:table==='items'?items.find(item=>item.id===id):table==='profiles'?{name:'Trader',username:'Trader',avatar_url:'',created_at:'2026-01-01T00:00:00Z'}:window.liked?{id:'like'}:null,error:null}),
 then:resolve=>{if(mutation){window.counts[id]+=mutation==='insert'?1:-1;window.liked=mutation==='insert';}return Promise.resolve({data:[],count:0,error:null}).then(resolve)}};return chain;};
 const Fixture=()=>{const [liked,setLiked]=React.useState(false);const [open,setOpen]=React.useState(false);
  const onLike=async()=>{const query=supabase.from('liked_items');if(liked)await query.delete().eq('item_id',ids[0]);else await query.insert({item_id:ids[0],user_id:user.id});refreshItemLikeCounts();setLiked(!liked);};
  return React.createElement(React.Fragment,null,React.createElement('div',{style:{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:'16px',maxWidth:'580px'}},
    ...[items[0],items[0],items[1],items[2]].map((item,i)=>React.createElement('section',{key:i,'aria-label':['First card','Same item','Zero likes','Many likes'][i]},React.createElement(ItemCard,{...item,isMatch:true,showLikeButton:true,liked:item.id===ids[0]?liked:false,onLike,onSelect:()=>setOpen(true)})))),
    React.createElement('button',{onClick:()=>setOpen(true)},'Open test popup'),React.createElement(ExploreItemModal,{open,item:items[0],onClose:()=>setOpen(false),liked,onLike:()=>setLiked(window.liked)}));};
 const host=document.createElement('div');document.body.replaceChildren(host);
 createRoot(host).render(React.createElement(QueryClientProvider,{client:new QueryClient({defaultOptions:{queries:{retry:false}}})},React.createElement(MemoryRouter,null,React.createElement(AuthContext.Provider,{value:{user,loading:false,supabaseConfigured:true}},React.createElement(Fixture)))));
}'''
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  page=await browser.new_page(viewport={'width':1140,'height':672})
  page.on('pageerror',lambda e:print('PAGEERROR',e))
  try:
   await page.goto('http://localhost:8080/item/fixture-invalid',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='Item not found',exact=True)).to_be_visible()
   actual = await page.evaluate('''async () => {
    const {supabase}=await import('/src/integrations/supabase/client.ts');
    return await supabase.rpc('get_item_like_counts',{item_ids:['49fd9a66-e1f7-49b8-934d-7541a8f054cd','00000000-0000-0000-0000-000000000000']});
   }''')
   assert actual['error'] is None, actual['error']
   assert actual['data']==[{'item_id':'49fd9a66-e1f7-49b8-934d-7541a8f054cd','like_count':2}], actual['data']
   print('PASS: actual anonymous API returns verified total and no private liker fields')
   await page.evaluate(STUB)
   first=page.get_by_role('region',name='First card',exact=True)
   same=page.get_by_role('region',name='Same item',exact=True)
   zero=page.get_by_role('region',name='Zero likes',exact=True)
   many=page.get_by_role('region',name='Many likes',exact=True)
   for region,count in [(first,'2'),(same,'2'),(zero,'0'),(many,'127')]:
    await region.hover()
    await expect(region.get_by_role('button',name='Like item',exact=True)).to_have_text(count)
   print('BATCHES',await page.evaluate('window.countCalls'))
   assert len(await page.evaluate('window.countCalls'))==1,'Card counts must batch into one call'
   await first.hover()
   await first.get_by_role('button',name='Like item',exact=True).click()
   await expect(first.get_by_role('button',name='Like item',exact=True)).to_have_text('3')
   await expect(same.get_by_role('button',name='Like item',exact=True)).to_have_text('3')
   await first.get_by_role('button',name='Like item',exact=True).click()
   await expect(first.get_by_role('button',name='Like item',exact=True)).to_have_text('2')
   await expect(same.get_by_role('button',name='Like item',exact=True)).to_have_text('2')
   print('PASS: zero/multi-digit counts, one batched call, like/unlike refresh both copies')
   await page.get_by_role('button',name='Open test popup',exact=True).click()
   dialog=page.get_by_role('dialog')
   await expect(dialog.get_by_role('button',name='Like',exact=True)).to_have_text('2')
   await dialog.get_by_role('button',name='Like',exact=True).click()
   await expect(dialog.get_by_role('button',name='Unlike',exact=True)).to_have_text('3')
   await dialog.get_by_role('button',name='Unlike',exact=True).click()
   await expect(dialog.get_by_role('button',name='Like',exact=True)).to_have_text('2')
   await page.screenshot(path='/tmp/browser/item-like-counts/popup.png')
   await page.set_viewport_size({'width':390,'height':844})
   await expect(dialog.get_by_role('button',name='Like',exact=True)).to_have_text('2')
   button=dialog.get_by_role('button',name='Like',exact=True)
   assert await button.evaluate('(el)=>el.scrollWidth<=el.clientWidth'),'Count must fit control'
   await page.screenshot(path='/tmp/browser/item-like-counts/mobile.png')
   print('PASS: actual popup like/unlike totals agree with cards, count fits mobile control')
  except Exception:
   print(await page.locator('body').aria_snapshot());await page.screenshot(path='/tmp/browser/item-like-counts/failure.png');raise
  await browser.close()
asyncio.run(main())
