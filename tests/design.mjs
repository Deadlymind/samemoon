import assert from 'node:assert/strict';
import {chromium,firefox,webkit} from 'playwright';
import {readFileSync} from 'node:fs';

const home='https://samemoon.deadlymind.com/';
const other='https://another-app.deadlymind.com/';
for(const engine of [chromium,firefox,webkit]){
  const browser=await engine.launch();
  try {
    for(const [width,height] of [[390,844],[1440,900]]) {
      const ctx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width,height},hasTouch:width===390});
      try {
        const page=await ctx.newPage();
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        page.on('request',r=>{if(r.url().startsWith('https:')&&![home,other].some(s=>r.url().startsWith(s)))errors.push(r.url());});
        await page.clock.setFixedTime(new Date('2026-12-29T22:12:14Z'));
        page.setDefaultTimeout(18000);
        async function ready(mode){
          await page.waitForFunction(mode=>(document.documentElement.dataset.look||'classic')===mode && !!document.querySelector('time[datetime]') && !!navigator.serviceWorker.controller,mode);
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
          if(mode==='new')await page.waitForFunction(()=>document.querySelector('#viewCity')?.textContent.length>0);
        }
        await page.goto(home);
        await ready('classic');
        await page.locator('#times button').first().click();
        const hash=new URL(page.url()).hash;
        const check=()=>assert.equal(new URL(page.url()).hash,hash);
        const switchTo=async mode=>{
          await page.locator('[data-switch]').click();
          await ready(mode);
          check();
        };
        await switchTo('new');
        const chosen=(await ctx.cookies(other)).find(c=>c.name==='loadout-look');
        assert.equal(chosen.value,'new');
        assert(chosen.expires>Date.now()/1000+360*86400);
        assert.equal((await page.request.get(other)).status(),200);
        assert.match(await (await page.request.get(other)).text(),/data-look="new"/);
        const theme=()=>page.locator('html').getAttribute('data-theme');
        const before=await theme();
        await page.locator('[data-theme-toggle]').click();
        assert.notEqual(await theme(),before);
        const first=await page.locator('#viewCity').textContent();
        await page.locator('#dialTurn').click();
        await page.waitForFunction(s=>document.querySelector('#viewCity').textContent!==s,first);
        const calendar=page.waitForEvent('download');
        await page.locator('#calendar').click();
        const ics=readFileSync(await (await calendar).path(),'utf8').replaceAll('\r\n ','');
        assert(ics.includes('URL:'+home+'?look=new'+hash));
        const caches=await page.evaluate(async()=>{
          const pages=await Promise.all(['/','/?look=new'].map(async path=>(await window.caches.match(path)).text()));
          return pages.map(page=>page.includes('data-look="new"'));
        });
        assert.deepEqual(caches,[false,true]);
        await ctx.setOffline(true);
        await page.reload();await ready('new');check();
        await switchTo('classic');await switchTo('new');
        await ctx.setOffline(false);
        await switchTo('classic');
        assert(!(await ctx.cookies(other)).some(c=>c.name==='loadout-look'));
        await page.goto(home+'?look=new'+hash);await ready('new');check();
        assert(!(await ctx.cookies(other)).some(c=>c.name==='loadout-look'));
        const missing=await page.goto(home+'missing?look=new');
        assert.equal(missing.status(),404);
        assert.equal(await page.locator('html').getAttribute('data-look'),'new');
        assert.deepEqual(errors,[]);
        console.log(engine.name(),width,'classic, dial, theme, calendar, cookie, offline, switch, 404 passed');
      } finally {await ctx.close();}
    }
  } finally {await browser.close();}
}
