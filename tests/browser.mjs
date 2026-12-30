import { chromium, firefox, webkit } from 'playwright';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {cityContrast} from './targets.mjs';

const home = 'http://127.0.0.1:4404/';
const clouds = readFileSync(new URL('./fixtures/clouds.json',import.meta.url),'utf8');
const server = spawn(process.execPath,['tools/serve.mjs'],{
  stdio:['ignore','pipe','inherit'], env:{...process.env,SAMEMOON_TEST:'1'}
});
try {
  await once(server.stdout,'data');
  for (const engine of [chromium,firefox,webkit]) {
    const browser = await engine.launch();
    try {
      const ctx = await browser.newContext({viewport:{width:390,height:844}});
      const page = await ctx.newPage();
      page.setDefaultTimeout(20000);
      const errors = [];
      page.on('pageerror',error=>errors.push(error.message));
      const requests=[];
      // Observe passively. Installing network routes changes Firefox's
      // offline reload behaviour. The test server enforces same-origin CSP.
      ctx.on('request',request=>{
        const url=new URL(request.url());
        if (/^https?:$/.test(url.protocol) && url.origin!==new URL(home).origin) {
          errors.push('Unexpected network request: '+url.href);
        }
      });
      // Record the call before returning fixture bytes. This survives reloads
      // and happens before the service worker can intercept a fetch.
      await page.exposeFunction('forecastFixture',href=>{
        requests.push(href);
        const url=new URL(href);
        if(url.origin!=='https://api.open-meteo.com' || url.pathname!=='/v1/forecast'){
          errors.push('Unexpected external fetch: '+href);
          throw Error('Unexpected external fetch');
        }
        return clouds;
      });
      await page.clock.setFixedTime(new Date('2026-12-29T22:12:14Z'));
      await page.addInitScript(()=>{
        const watch=new MutationObserver(()=>{
          const group=document.querySelector('.sides');
          if(group && !group.hidden){
            window.readyTogether=!!document.querySelector('#first time[datetime]') && !document.querySelector('#lunar').hidden;
            watch.disconnect();
          }
        });
        watch.observe(document,{attributes:true,attributeFilter:['hidden'],subtree:true});
        const fetchLocal=window.fetch.bind(window);
        window.fetch=async (resource, options)=>{
          const url=new URL(resource instanceof Request ? resource.url : resource, location.href);
          if(url.origin===location.origin) return fetchLocal(resource, options);
          const body=await window.forecastFixture(url.href);
          return new Response(body,{headers:{'Content-Type':'application/json'}});
        };
        Object.defineProperty(navigator,'clipboard',{value:{writeText:async url=>{window.copied = url;}}});
      });
      page.setDefaultTimeout(15000);
      await page.goto(home);
      const ready = async () => {
        await page.locator('#actions').waitFor();
        assert.equal(await page.locator('#times button').count(),2);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      };
      await ready();
      assert.equal(await page.evaluate(()=>window.readyTogether),true,'Initial rows and Moon appear in one paint');
      assert.equal(requests.length,0);
      for(const width of [320,390,844]){
        await page.setViewportSize({width,height:width===844?390:844});
        const metrics=await page.evaluate(()=>{
          const nodes=[...document.querySelectorAll('*')].map(n=>[n,parseFloat(getComputedStyle(n).fontSize),n.style.fontSize]);
          nodes.forEach(([n,size])=>n.style.fontSize=size*2+'px');
          const clocks=[...document.querySelectorAll('time')].map(el=>el.getBoundingClientRect());
          const [a,b]=clocks;
          const fits=document.documentElement.scrollWidth<=innerWidth && (a.right<=b.left || a.bottom<=b.top);
          nodes.forEach(([n,,s])=>n.style.fontSize=s);
          return fits;
        });
        assert.ok(metrics,'Double-size times fit at '+width);
        assert.ok(await page.locator('footer a,.weather a').evaluateAll(links=>links.every(a=>a.offsetHeight>=44&&a.offsetWidth>=44)));
      }
      await page.setViewportSize({width:390,height:844});
      // Returning to the first suggestion is a deliberate choice, too.
      await page.locator('#times button').last().click();
      await page.locator('#times button').first().click();
      const returned=page.url();
      await page.locator('#weather').click();
      await page.waitForFunction(()=>document.querySelector('#weatherNote').textContent==='Cloud cover included');
      assert.equal(page.url(),returned);
      assert.equal(requests.length,1);
      requests.length=0;
      await page.evaluate(()=>localStorage.removeItem('samemoon-clouds-v1'));
      await page.goto('about:blank');
      await page.goto(home);
      await ready();
      const initial = page.url();
      await page.locator('#weather').click();
      await page.waitForFunction(()=>document.querySelector('#weatherNote').textContent==='Cloud cover included');
      assert.equal(requests.length,1);
      assert.deepEqual(Object.fromEntries(new URL(requests[0]).searchParams),{
        latitude:'48.86,40.71', longitude:'2.35,-74.01',
        hourly:'cloud_cover',timeformat:'unixtime',forecast_days:'9'
      });
      const conditions=await page.locator('.condition:visible').allTextContents();
      assert.equal(conditions.length,2);
      assert.ok(conditions.every(s=>s.endsWith(' · 0% cloud')));
      assert.notEqual(page.url(),initial);
      await page.locator('#times button').first().click();
      await page.locator('#copy').click();
      const shared = await page.evaluate(()=>window.copied);
      assert.equal(shared,page.url());
      await page.locator('#weather').click();
      await page.waitForFunction(()=>document.querySelector('#weatherNote').textContent==='Cloud cover included' && !document.querySelector('#weather').disabled);
      await ready();
      assert.equal(page.url(),shared,'Checking clouds preserves a deliberate choice');
      const when = await page.locator('#first time').getAttribute('datetime');
      const saved=page.waitForEvent('download');
      await page.locator('#calendar').click();
      assert.match((await saved).suggestedFilename(),/\.ics$/);
      await page.reload();
      await ready();
      assert.equal(await page.locator('#first time').getAttribute('datetime'),when);
      assert.equal(requests.length,2);
      assert.equal(await page.locator('#first .condition').textContent().then(s=>s.includes('cloud')),true);
      for(const name of ['Berlin','Madrid']){
        await page.locator('#addCity').click();
        await page.locator('#query').fill(name);
        await page.locator('#query').press('Enter');
        await ready();
      }
      const groupURL=page.url();
      for (const width of [1440,320,390]){
        await page.setViewportSize({width,height:844});
        const ratios=await page.evaluate(cityContrast);
        assert.equal(ratios.length,8);
        assert.ok(ratios.every(r=>r>=4.5),width+' sky contrast '+ratios);
      }
      assert.match(groupURL,/#2988507\.5128581\.2950159\.3117735-/);
      await page.reload();
      await ready();
      assert.equal(await page.locator('article:visible time').count(),4);
      await page.locator('#views').click();
      const discs=await page.locator('#observations canvas').evaluateAll(els=>els.map(n=>n.toDataURL()));
      assert.equal(new Set(discs).size,4);
      await page.locator('#observe [data-dismiss]').click();
      await page.locator('#now').click();
      await page.evaluate(()=>Object.defineProperty(window,'DeviceOrientationEvent',{value:{requestPermission:async()=>'denied'},configurable:true}));
      await page.locator('#compass').click();
      await page.waitForFunction(()=>document.querySelector('#heading').textContent.includes('No compass'));
      await page.locator('#observe [data-dismiss]').click();
      await page.locator('#third .remove').click();
      await ready();
      assert.equal(await page.locator('article:visible').count(),3);
      await page.locator('#undo').click();
      await ready();
      assert.equal(page.url(),groupURL);
      const postcard=page.waitForEvent('download');
      await page.locator('#picture').click();
      const png=readFileSync(await (await postcard).path());
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1200,1540]);
      await page.locator('#eclipses').click();
      await page.locator('.dates button').first().click();
      await ready();
      assert.notEqual(page.url(),groupURL);
      await page.goto(shared);
      await ready();
      await page.setViewportSize({width:360,height:800});
      const pick = async (side,name) => {
        await page.locator('#'+side+' .place').click();
        await page.locator('#query').fill('zzzzzzzzzzzzz');
        assert.equal(await page.locator('#cities button').count(),0);
        await page.locator('#query').fill(name);
        await page.locator('#query').press('Enter');
      };
      await pick('second','Sydney');
      await page.locator('#message').waitFor();
      assert.match(await page.locator('#message').innerText(),/No shared time/);
      await ready();
      await page.setViewportSize({width:1440,height:960});
      await pick('first','London');
      await pick('second','Auckland');
      await page.locator('#absence').waitFor();
      assert.match(await page.locator('#absence').innerText(),/too far apart/);
      await page.goBack();
      await page.waitForFunction(()=>document.querySelector('#second .place span').textContent==='Sydney');
      await page.goto(shared);
      await ready();
      await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
      await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
      await ctx.setOffline(true);
      await page.reload();
      await ready();
      assert.equal(await page.locator('#first time').getAttribute('datetime'),when);
      assert.equal(requests.length,2);
      assert.deepEqual(errors,[]);
      assert.ok(await page.evaluate(()=>localStorage.getItem('samemoon-clouds-v1')));
      await page.clock.setFixedTime(new Date('2027-01-10T11:41:14Z'));
      await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
      assert.equal(await page.evaluate(()=>localStorage.getItem('samemoon-clouds-v1')),null);
      assert.match(await page.locator('#message').textContent(),/has passed/);
      await page.locator('#copy').click();
      assert.equal(await page.evaluate(()=>window.copied),undefined);
      const plain = await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:568}});
      await plain.goto(home);
      assert.ok(await plain.locator('.dawn').isVisible());
      assert.match(await plain.locator('header').innerText(),/Moon together/);
      await plain.close();
      const pseudo=await browser.newPage({viewport:{width:320,height:568}});
      await pseudo.goto(home+'?pseudo=1');
      await pseudo.locator('#actions').waitFor();
      for (const control of ['#help','#views','#now','#eclipses','#first .place']) {
        await pseudo.locator(control).click();
        await pseudo.locator('dialog[open]').waitFor();
        const unmarked=await pseudo.evaluate(()=>[...document.querySelectorAll('[data-text],[data-label],[data-alt],[data-content]')].filter(el=>{
          const string=el.dataset.label?el.getAttribute('aria-label'):el.dataset.alt?el.alt:el.dataset.content?el.content:el.textContent;
          return !(string.startsWith('⟦') && string.endsWith('⟧'));
        }).map(n=>n.outerHTML.slice(0,100)));
        assert.deepEqual(unmarked,[]);
        await pseudo.locator('dialog[open] [data-dismiss]').click();
      }
      await pseudo.goto(home+'missing?pseudo=1');
      await pseudo.waitForFunction(()=>document.title.startsWith('⟦'));
      assert.match(await pseudo.locator('h1').textContent(),/^⟦.+⟧$/);
      await pseudo.close();
      console.log(engine.name(),'passed, including offline reload');
      await ctx.close();
    } finally { await browser.close(); }
  }
} finally { server.kill(); }
