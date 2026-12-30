import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { readCities, findCities, makeHash, fromHash } from '../src/cities.mjs';
import { plan, minute, moment } from '../src/planner.mjs';
import { parseForecast, cached } from '../src/weather.mjs';
import { calendar } from '../src/calendar.mjs';
import { sites } from './sites.mjs';
import { projected, relativeBearing, eclipses, shadow } from '../src/horizon.mjs';
import { english } from '../src/en.mjs';
import { t } from '../src/words.mjs';
import { loadPack } from '../tools/packs.mjs';

// The compass indexes clockwise by 22.5 degrees from true north.
const bearings = {
  zh:'北 东北偏北 东北 东北偏东 东 东南偏东 东南 东南偏南 南 西南偏南 西南 西南偏西 西 西北偏西 西北 西北偏北',
  pt:'N NNE NE LNE L LSE SE SSE S SSO SO OSO O ONO NO NNO'
};
for (const [code,labels] of Object.entries(bearings)) {
  const {words} = await loadPack(code);
  assert.deepEqual(words.directions,labels.split(' '),code+' compass directions in clockwise order');
}

const all = readCities(readFileSync(new URL('../cities.tsv',import.meta.url),'utf8'));
for(const page of ['index.html','404.html','_new/index.html','_new/404.html']){
  const html=readFileSync(new URL('../'+page,import.meta.url),'utf8');
  for(const [,key,text] of html.matchAll(/data-text="(\w+)"[^>]*>([^<]*)</g)){
    assert(Object.hasOwn(english,key));
    if(text)assert.equal(text,english[key]);
  }
}
assert.throws(()=>t('event',{}));
assert.equal(t('high',{angle:24}),'24° high');
assert.equal(t('datedCity',{name:'Paris',date:'30 Dec 2026'}),'30 Dec 2026 (Paris)');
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
const almostMidnight = Date.UTC(2026,11,29,23,29);
const partialWeek = {...weather,at:almostMidnight};
globalThis.localStorage.getItem=()=>JSON.stringify(partialWeek);
Date.now=()=>almostMidnight;
assert.ok(cached(cities));
Date.now=()=>almostMidnight+5*3600000;
assert.ok(cached(cities)===null,'cached forecast must cover the week from the current minute');
// Day nine covers rounding at 23:30 UTC and the six-hour cache window.
const extended = JSON.parse(readFileSync(new URL('./fixtures/clouds.json',import.meta.url)));
for(const {hourly} of extended)for(let h=0;h<24;h++){
  hourly.time.push(hourly.time.at(-1)+3600);
  hourly.cloud_cover.push(100);
}
const fresh = parseForecast(extended,cities,almostMidnight+minute);
globalThis.localStorage.getItem=()=>JSON.stringify(fresh);
let dropped=[];
globalThis.localStorage.removeItem=key=>dropped.push(key);
assert.ok(cached(cities));
assert.deepEqual(dropped,[]);
Date.now=()=>almostMidnight+minute+6*3600000;
assert.equal(cached(cities),null);
assert.deepEqual(dropped,['samemoon-clouds-v1'],'remove the expired cloud record');
globalThis.localStorage.getItem=()=>JSON.stringify({...fresh,at:Date.now()+2000});
assert.equal(cached(cities),null);
assert.equal(dropped.length,2,'a clock rollback must not retain the record');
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

const group=[...cities,city('Berlin'),city('Madrid')];
for(const count of [3,4]){
  const places=group.slice(0,count);
  const result=plan({cities:places,now});
  assert.equal(result.choices.length,3);
  for(const time of result.choices) {
    assert.equal(time.views.length,count);
    assert(time.views.every(v=>v.alt>=10));
    assert.deepEqual(fromHash(all,makeHash(places,time.ms),now),{cities:places,pin:time.ms});
  }
}
assert.equal(fromHash(all,'#2988507.5128581.2988507-29979833',now),null);
assert.equal(plan({cities:[...cities,...impossible],now}).state,'far');
assert.equal(relativeBearing(2,358),4);
assert.equal(relativeBearing(89,0,90),-1);
assert.equal(projected({az:0,alt:20},{az:0,alt:40}),-Math.PI/2);
assert.equal(projected({az:0,alt:20},{az:0,alt:-40}),Math.PI/2);
const events=eclipses(group,now);
assert(events.length>0 && events.length<=3);
for(const e of events){
  assert(e.ms>=now && moment(e.ms,group).views.every(v=>v.alt>=10));
  assert(e.depth>0.055 && shadow(e.ms+86400000)<0);
  assert.equal(plan({cities:group,now,pin:e.ms}).choices[0].ms,e.ms);
}
console.log('Group links, four horizons, sight lines, compass wrap and estimated eclipse windows passed.');
