import { chromium, firefox, webkit } from 'playwright';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const home = 'http://127.0.0.1:4404/';
const clouds = readFileSync(new URL('./fixtures/clouds.json',import.meta.url),'utf8');
const server = spawn(process.execPath,['tools/serve.mjs'],{stdio:['ignore','pipe','inherit']});
try {
  await once(server.stdout,'data');
  for (const engine of [chromium,firefox,webkit]) {
    const browser = await engine.launch();
    try {
      const ctx = await browser.newContext({viewport:{width:390,height:844}});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror',error=>errors.push(error.message));
      let requests=0;
      await ctx.route('https://**',async route=>{
        const url=new URL(route.request().url());
        assert.equal(url.hostname,'api.open-meteo.com');
        requests++;
        return route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:clouds});
      });
      await page.clock.setFixedTime(new Date('2026-12-29T22:12:14Z'));
      await page.addInitScript(()=>{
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
      assert.equal(requests,0);
      const initial = page.url();
      await page.locator('#weather').click();
      await page.getByText('Cloud cover included',{exact:true}).waitFor({state:'attached'});
      assert.equal(requests,1);
      assert.notEqual(page.url(),initial);
      await page.locator('#times button').first().click();
      await page.locator('#copy').click();
      const shared = await page.evaluate(()=>window.copied);
      assert.equal(shared,page.url());
      const when = await page.locator('#first time').getAttribute('datetime');
      const saved=page.waitForEvent('download');
      await page.locator('#calendar').click();
      assert.match((await saved).suggestedFilename(),/\.ics$/);
      await page.reload();
      await ready();
      assert.equal(await page.locator('#first time').getAttribute('datetime'),when);
      assert.equal(requests,1);
      assert.equal(await page.locator('#first .condition').textContent().then(s=>s.includes('cloud')),true);
      await page.setViewportSize({width:360,height:800});
      const pick = async (side,name) => {
        await page.locator('#'+side+' button').click();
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
      await page.goto(shared);
      await ready();
      await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
      await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
      await ctx.setOffline(true);
      await page.reload();
      await ready();
      assert.equal(await page.locator('#first time').getAttribute('datetime'),when);
      assert.equal(requests,1);
      assert.deepEqual(errors,[]);
      console.log(engine.name(),'passed, including offline reload');
      await ctx.close();
    } finally { await browser.close(); }
  }
} finally { server.kill(); }
