// Run after the local Caddy container is serving the packed site.
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {English,loadPack,languages} from '../tools/packs.mjs';
import {shortTargets,enlargedArrows} from './targets.mjs';
const host='https://samemoon.deadlymind.com/';
const browser=await chromium.launch({args:['--host-resolver-rules=MAP *.deadlymind.com 127.0.0.1:443','--ignore-certificate-errors']});
try{
 for(const modern of [false,true]){
  const ctx=await browser.newContext({ignoreHTTPSErrors:true,reducedMotion:'reduce',colorScheme:'light'});
  try{
   const p=await ctx.newPage();
   p.setDefaultTimeout(15000);
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(host))errors.push(r.url())});
   const wait=lang=>p.waitForFunction(lang=>document.documentElement.lang===lang&&
       document.querySelector('#times button')&&document.querySelector('[data-language]')?.value===lang&&
       !document.documentElement.hasAttribute('data-arriving')&&!!navigator.serviceWorker.controller,lang);
   const picture=async (name,lang)=>{
    const stats=await p.evaluate(async()=>{
      await document.fonts.ready;
      const page=document.documentElement;
      const boxes=[...document.querySelectorAll('button,a,input,summary,dialog[open],h1,h2,p')].filter(el=>el.offsetWidth);
      return {overflow:page.scrollWidth-innerWidth,dir:page.dir,cut:boxes.filter(el=>el.clientWidth>0 &&
        el.scrollWidth>el.clientWidth+3 && ['hidden','clip'].includes(getComputedStyle(el).overflowX)).map(el=>el.id||el.localName)};
    });
    assert(stats.overflow<=0,lang+' '+name+' page overflow '+stats.overflow);
    assert.equal(stats.dir,['ar','ur'].includes(lang)?'rtl':'ltr');
    assert.deepEqual(stats.cut,[],lang+' '+name+' clipped '+stats.cut);
    assert.deepEqual(await p.evaluate(shortTargets),[],lang+' '+name+' small touch targets');
    await p.screenshot({path:'checks/'+(modern?'new':'classic')+'/'+lang+'-'+p.viewportSize().width+'-'+name+'.png'});
   };
   const change=async lang=>{
    await p.locator('[data-language]').selectOption(lang);
    await p.waitForURL(url=>url.searchParams.get('lang')===lang);
    await wait(lang);
   };
   for(const lang of languages){
    const query='?look='+(modern?'new-kept':'classic')+'&lang='+lang;
    const words=lang==='en'?English:(await loadPack(lang)).words;
    const head=await ctx.request.get(host+query);
    const source=await head.text();
    assert.equal(head.status(),200);
    assert(source.includes('lang="'+lang+'"'));
    assert.equal((source.match(/hreflang=/g)||[]).length,21);
    assert(source.includes(lang==='en'?'/share.jpg':'/social/'+lang+'.jpg'));
    await p.goto(host+query);
    await wait(lang);
    assert.equal(await p.title(),words.title);
    assert.equal(await p.locator('[data-language] option').count(),20);
    assert.equal(await p.locator('html').getAttribute('data-look')==='new',modern);
    for(const [width,height] of [[320,568],[390,844],[1440,900]]){
     await p.setViewportSize({width,height});
     await p.evaluate(()=>scrollTo(0,0));
     await picture('start',lang);
     await p.locator('#first .place').click();
     await p.locator('#query').fill('Berlin');
     await p.locator('#cities button').first().waitFor();
     await picture('cities',lang);
     await p.keyboard.press('Escape');
     assert(await p.evaluate(()=>!document.querySelector('#picker').open &&
       document.activeElement===document.querySelector('#first .place')));
     await p.locator('#help').click();
     await picture('help',lang);
     await p.keyboard.press('Escape');
     await p.locator('#times button').first().click();
     await picture('result',lang);
    }
    if(['ar','ja','ru','de','hi'].includes(lang)){
      await p.locator('#first .place').click();
      await p.locator('#query').fill('Berlin');
      await p.locator('#cities button').first().click();
      await p.locator('#times button').first().click();
      const selected=new URL(p.url()).hash;
      for(const [id,kind] of [['calendar','ics'],['picture','png']]){
       const [file]=await Promise.all([p.waitForEvent('download'),p.locator('#'+id).click()]);
       const data=await readFile(await file.path());
       assert(file.suggestedFilename().endsWith('.'+kind));
       if(kind==='ics'){
        const cal=data.toString().replaceAll('\r\n ','');
        assert(cal.includes('BEGIN:VEVENT')&&cal.includes('Berlin')&&cal.includes(selected));
        assert(!cal.includes('lang='));
        assert.equal(cal.includes('?look=new'),modern);
       }else{
        assert.equal(data.readUInt32BE(16),1200);
        assert.equal(data.readUInt32BE(20),970);
        const size=await p.evaluate(async src=>{
          const image=new Image();
          image.src='data:image/png;base64,'+src;
          await image.decode();
          return [image.width,image.height];
        },data.toString('base64'));
        assert.deepEqual(size,[1200,970]);
       }
      }
      await change('en');
      assert.equal(new URL(p.url()).hash,selected);
      await ctx.setOffline(true);
      await change(lang);
      assert.equal(new URL(p.url()).hash,selected);
      await ctx.setOffline(false);
    }
    if (!modern && lang==='ur'){
      await p.setViewportSize({width:320,height:568});
      await p.goto(host+query+'#2759794-2950159');
      await wait(lang);
      assert.equal(await p.locator('#first .place span').evaluate(async el=>{
        await document.fonts.ready;
        const range=document.createRange();
        range.selectNodeContents(el);
        return el.textContent==='Amsterdam' && range.getClientRects().length===1;
      }),true,'Amsterdam should fit without an orphaned letter');
    }
    if(modern && lang==='en'){
      await p.setViewportSize({width:320,height:568});
      const gaps=await p.evaluate(enlargedArrows);
      assert.equal(gaps.length,2);
      assert(gaps.every(gap=>gap>=0),'Alternative arrows should fit at 200% text');
    }
    const error=await p.goto(host+'missing'+query);
    assert.equal(error.status(),404);
    await p.waitForFunction(s=>document.querySelector('h1').textContent===s,words.missing);
    console.log(modern?'new':'classic',lang,'three widths, dialogs, result and 404 passed');
   }
   assert.deepEqual(errors,[]);
  } finally {await ctx.close();}
 }
}finally{await browser.close()}
