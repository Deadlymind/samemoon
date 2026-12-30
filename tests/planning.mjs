import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { readCities, findCities, makeHash, fromHash } from '../src/cities.mjs';
import { plan, minute, moment } from '../src/planner.mjs';
import { parseForecast, cached } from '../src/weather.mjs';
import { calendar } from '../src/calendar.mjs';
import { sites } from './sites.mjs';

const all = readCities(readFileSync(new URL('../cities.tsv',import.meta.url),'utf8'));
const city = name => findCities(all,name)[0];
const now = Date.UTC(2026,11,29,22,12,14);
const cities = [city('Paris'), city('New York')];
const weather = parseForecast(JSON.parse(readFileSync(new URL('./fixtures/clouds.json',import.meta.url))),cities,now);
assert.equal(all.size,34319);
for (const [name,lat,lon,zone] of sites) {
  const stored = city(name);
  assert.deepEqual([stored.lat,stored.lon,stored.zone],[lat,lon,zone]);
}
assert.equal(city('Sao Paulo').name,'São Paulo');
assert.equal(city('Tromso').name,'Tromsø');
assert.equal(city('zzzzzzzzzzz'),undefined);
assert.equal(fromHash(all,'#1-3-'+'0'.repeat(100000),now),null);
assert.equal(fromHash(all,'#2988507-5128581-00000000',now),null);
assert.equal(findCities(all,'Redford').filter(city=>city.region==='MI').length,1);
assert.equal(all.get('7259466').name,'Redford'); // Old links still resolve.
const incomplete = cities.map(()=>({hourly:{time:[Math.round(now/3600000)*3600],cloud_cover:[9]}}));
assert.throws(()=>parseForecast(incomplete,cities,now));
const broken = JSON.parse(readFileSync(new URL('./fixtures/clouds.json',import.meta.url)));
broken[0].hourly.cloud_cover[65]=null;
assert.throws(()=>parseForecast(broken,cities,now));
const previousNow = Date.now;
Date.now = ()=>now;
const badCache = structuredClone(weather);
badCache.values[cities[0].id][Math.round(now/3600000)*3600+36000]=-999;
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>JSON.stringify(badCache)}});
assert.equal(cached(cities),null);
delete globalThis.localStorage;
Date.now = previousNow;

const plain = plan({cities,now});
assert.equal(plain.choices.length,3);
const cloudy = plan({cities,now,weather});
assert.notEqual(plain.best,cloudy.best);
assert.ok(cloudy.choices[0].views.every(v=>v.cloud===0));
for (const option of plain.choices) {
  const link = makeHash(cities,option.ms);
  const shared = fromHash(all,link,now);
  assert.equal(plan({...shared,now:now+20000}).choices[0].ms,option.ms);
  assert.ok(option.views.every(v=>v.alt>=10));
  assert.ok(option.ms>now && option.ms<now+7*1440*minute);
}

const impossible = [city('London'),city('Auckland')];
assert.equal(plan({cities:impossible,now}).state,'far');
const later = [city('Paris'),city('Sydney')];
const delayed = plan({cities:later,now});
assert.equal(delayed.state,'later');
assert.ok(delayed.first>=now+7*1440*minute);
// Independent 1-minute brute-force scan checks that skipping missed no window.
for(let ms=Math.ceil(now/minute)*minute;ms<delayed.first;ms+=minute){
  assert.ok(moment(ms,later).views.some(v=>v.alt<10));
}
assert.ok(moment(delayed.first,later).views.every(v=>v.alt>=10));
const description='São Paulo · 月を見よう · '.repeat(8);
const file = calendar({cities,now,ms:plain.best,summary:'Paris, New York',description,url:'https://example.org/#test'});
assert.ok(file.split('\r\n').every(row=>Buffer.byteLength(row)<=75));
assert.ok(file.replaceAll('\r\n ','').includes('DESCRIPTION:'+description));
assert.match(file,/DTSTART:\d{8}T\d{6}Z\r\n/);
console.log('Cities, links, calendars, cloud ranking and first future minute passed.');
