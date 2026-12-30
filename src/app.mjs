import { words as w, t, locale, translate } from './words.mjs';
import { readCities, findCities, makeHash, fromHash } from './cities.mjs';
import { getWeather, cached, remaining } from './weather.mjs';
import { calendar } from './calendar.mjs';
import { local } from './time.mjs';
import { icon } from './icons.mjs';
import { drawMoon, drawSky } from './drawing.mjs';
import { localDisc, eclipses, relativeBearing } from './horizon.mjs';
import { moment } from './planner.mjs';
import { postcard } from './postcard.mjs';
import { modern, mountFrame, shareURL } from './frame.mjs';

const $ = selector => document.querySelector(selector);
const sides = [$('#first'), $('#second')];
for (const id of ['third','fourth']) {
  const side=document.createElement('article');
  side.id=id;
  side.hidden=true;
  $('.sides').append(side);
  sides.push(side);
}
const picker = $('#picker'), query = $('#query'), list = $('#cities');
const region = new Intl.DisplayNames([locale], {type:'region'});
const country = c => c.region?t('placeRegion',{name:c.region,region:region.of(c.country)}):region.of(c.country);
const cityDate = (time, city) => local(time, city.zone);
const btn = () => document.createElement('button');
const text = (node, value) => { node.textContent = value };
const show = (node,value) => { text(node,value); node.hidden = !value };
const direction = v => t('bearing',{direction:w.directions[Math.round(v.az/22.5)%16],angle:Math.round(v.az)%360});
const altitude = v => w.high(Math.round(v.alt));
const condition = v => {
  const sky=w.sky[v.sun <= -9 ? 0 : v.sun < 0 ? 1 : 2];
  return v.cloud==null?sky:t('conditions',{sky,cloud:w.cloud(Math.round(v.cloud))});
};
const phaseName = ({lit,waxing}) => w.phases[
  lit < 0.01 ? 0 : lit > 0.99 ? 4 : (waxing ? 1 : 7)
  + (waxing ? 1 : -1)*(lit < 0.47 ? 0 : lit < 0.53 ? 1 : 2)
];

let all, cities, plan, choice, changing, weather, controller, worker, copyTimer, weatherTimer;
let invalidLink = false, shared = false, picked = false, expiry;
let loadingCities = true;
let removed;
const selected = () => plan?.choices[choice];

translate();
mountFrame(w);
$('.skip').onclick=e=>{e.preventDefault();$('#planner').focus();};
document.title = w.title;
query.placeholder = w.search;
for (const [i, side] of sides.entries()) {
  side.append($('#city').content.cloneNode(true));
  const button = side.querySelector('button');
  button.disabled = true;
  button.onclick = () => pick(i);
  side.querySelector('.remove').onclick = () => {
    removed={cities:[...cities],ms:selected()?.ms};
    cities.splice(i,1);
    start(null,cached(cities),true);
    $('#undo').focus();
  };
}
function pick(i) {
  changing=i;
  text($('#choose'),i===cities.length?w.readyAdd:w.find);
  query.value='';
  matches();
  picker.showModal();
  query.focus();
}
$('#addCity').onclick=()=>pick(cities.length);
$('#undo').onclick=()=>{
  if(!removed) return;
  const {cities:previous,ms}=removed;
  cities=previous;
  removed=null;
  start(ms,cached(cities),true);
};
for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
$('#help').onclick = () => $('#about').showModal();
$('#help').hidden = false;
$('#privacy').onclick=()=>{ $('#about').showModal(); $('#about h3').scrollIntoView({block:'center'}); };
for (const b of document.querySelectorAll('[data-dismiss]')) b.onclick = () => b.closest('dialog').close();

function matches() {
  const result = findCities(all,query.value);
  list.replaceChildren();
  text($('#matches'), !result.length ? w.noneFound : query.value.trim() ? w.results : w.frequent);
  for (const city of result) {
    const option = btn();
    option.dataset.city = city.id;
    const place = document.createElement('span');
    text(place,city.name);
    const detail = document.createElement('small');
    text(detail, country(city));
    option.append(place, detail);
    if (cities[changing]?.id === city.id) option.setAttribute('aria-current','true');
    list.append(option);
  }
  list.scrollTop = 0;
}
query.oninput = matches;
picker.onkeydown = event => {
  if (event.isComposing) return;
  if (event.key==='Escape') {
    // Search inputs otherwise consume the first Escape to clear the query.
    event.preventDefault();
    const source=changing===cities.length?$('#addCity'):sides[changing].querySelector('.place');
    picker.close();
    source.focus({preventScroll:true});
    return;
  }
  if (!list.children.length) return;
  const el = document.activeElement;
  if (el === query && event.key === 'Enter') {
    event.preventDefault();
    list.firstElementChild.click();
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    if (event.key === 'ArrowUp') (el === query ? list.lastElementChild : el.previousElementSibling ?? query).focus();
    else (el === query ? list.firstElementChild : el.nextElementSibling ?? query).focus();
  }
};
list.onclick = event => {
  const button = event.target.closest('[data-city]');
  if (!button) return;
  const city = all.get(button.dataset.city);
  try { cityDate(Date.now(),city); }
  catch { text($('#matches'),w.unavailable); return; }
  const previous=cities.findIndex(c=>c.id===city.id);
  if (previous>=0 && changing===cities.length) { text($('#matches'),w.duplicate); return; }
  picker.close();
  if (previous===changing) return;
  if (previous>=0) cities[previous]=cities[changing];
  cities[changing]=city;
  removed=null;
  invalidLink = false;
  start(null, cached(cities), true);
};

function showCities() {
  $('.sides').hidden = false;
  $('.dawn').setAttribute('hidden','');
  $('#manage').hidden=false;
  $('#addCity').hidden=cities.length===4;
  $('#undo').hidden=!removed;
  $('#addCity').disabled=loadingCities;
  $('#views').hidden=true;
  $('.sides').dataset.count=cities.length;
  $('#times').classList.toggle('group',cities.length>2);
  for (const [i,side] of sides.entries()) {
    const button = side.querySelector('.place');
    const city = cities[i];
    side.hidden=!city;
    if(!city) continue;
    const remove=side.querySelector('.remove');
    remove.hidden=i<2;
    text(remove,w.remove(city.name));
    text(button.querySelector('span'),city.name);
    button.setAttribute('aria-label',w.choose(city.name,country(city)));
    button.title = t('placeRegion',{name:city.name,region:country(city)});
    button.disabled = loadingCities;
    side.querySelector('.details').hidden = true;
  }
  if(!modern) drawSky($('#sky'),cities);
}

function start(pin,forecast = cached(cities), remember = false) {
  if($('#observe').open) $('#observe').close();
  clearTimeout(expiry);
  controller?.abort();
  controller = null;
  worker?.terminate();
  weather = forecast;
  clearTimeout(weatherTimer);
  if(weather)weatherTimer=setTimeout(expireForecast,remaining(weather));
  shared = Boolean(pin);
  picked = false;
  choice = 0;
  plan = null;
  resetCopy();
  // On first load leave the static Moon in place until the clock rows
  // and the real Moon can be painted together.
  const firstPaint = $('.sides').hidden;
  if (!firstPaint) showCities();
  text($('#label'),w.searching);
  $('#lunar').hidden = $('#actions').hidden = $('#other').hidden = true;
  $('#absence').hidden = $('#message').hidden = $('#advice').hidden = true;
  $('#feedback').textContent = '';
  const hash = makeHash(cities,pin);
  if (location.hash !== hash) history[remember?'pushState':'replaceState'](null,'',hash);
  const job = worker = new Worker(new URL('./worker.mjs', import.meta.url), {type:'module'});
  job.onmessage = ({data}) => {
    if(job!==worker) return;
    job.terminate();
    plan = data;
    invalidLink ||= Boolean(plan.invalid);
    if (plan.invalid) shared = false;
    if (firstPaint) showCities();
    render();
  };
  job.onerror = () => { if(job===worker) failed(); };
  worker.postMessage({cities,now:Date.now(),pin,weather});
}

function details(side,time,i) {
  const v = time.views[i];
  const {clock,date,offset,year} = cityDate(time.ms,cities[i]);
  const detail = side.querySelector('.details');
  detail.hidden = false;
  text(detail.querySelector('.date'),t('dateWithYear',{date,year}));
  text(detail.querySelector('.time'),clock);
  detail.querySelector('time').dateTime = new Date(time.ms).toISOString();
  text(detail.querySelector('.offset'), offset);
  text(detail.querySelector('.bearing span'),direction(v));
  detail.querySelector('.bearing i').style.transform = 'rotate('+v.az+'deg)';
  text(detail.querySelector('.height'), altitude(v));
  text(detail.querySelector('.condition'), condition(v));
}

function otherTimes() {
  const times = $('#times');
  times.replaceChildren();
  $('#other').hidden = plan.choices.length < 2;
  for (const [i,time] of plan.choices.entries()) {
    if (i === choice) continue;
    const button = btn();
    const disc = document.createElement('canvas');
    disc.width = disc.height = 100;
    drawMoon(disc,time);
    button.append(disc);
    for (const city of cities) {
      const {clock,date} = cityDate(time.ms,city);
      const block = document.createElement('span');
      const name = document.createElement('span');
      const localTime = document.createElement('strong');
      const day = document.createElement('small');
      text(name,city.name);
      text(localTime,clock);
      text(day,date);
      block.append(name,localTime,day);
      button.append(block);
    }
    button.insertAdjacentHTML('beforeend',icon('right'));
    button.onclick = () => {
      choice = i;
      picked = true;
      history.pushState(null,'',makeHash(cities,time.ms));
      invalidLink = false;
      resetCopy();
      render();
      $('#first button').focus({preventScroll:true});
      $('.sky').scrollIntoView({block:'nearest'});
    };
    times.append(button);
  }
}

function notice(time) {
  const notes = [];
  if (invalidLink) notes.push(w.invalid);
  if (time.ms + 60000 <= Date.now()) notes.push(w.previous);
  if (plan.state === 'later') {
    const dates = cities.map(c => {
      const d = cityDate(plan.first,c);
      return t('datedCity',{name:c.name,date:t('dateWithYear',d)});
    });
    notes.push(w.later,w.first(...dates));
  }
  show($('#message'),notes.join(' '));
  if (time.ms + 60000 <= Date.now()) {
    const refresh = btn();
    text(refresh,w.again);
    refresh.onclick = () => start(null,cached(cities),true);
    $('#message').append(refresh);
  }
  show($('#advice'), time.lit < 0.025 ? w.dim : time.views.some(v=>v.sun >= 0) ? w.daylight : '');
}

function render() {
  const time = selected();
  const hash = makeHash(cities, time?.ms);
  if (location.hash !== hash) history.replaceState(null,'',hash);
  $('#feedback').textContent = '';
  if (!time) {
    text($('#label'),w.find);
    show($('#absence'),w[plan.state]);
    return;
  }
  const label = shared && choice===0 ? w.saved : time.ms===plan.best ? w.best : w.other;
  $('#label').innerHTML = icon('spark');
  $('#label').append(label);
  $('#lunar').hidden = $('#actions').hidden = false;
  $('#views').hidden=false;
  cities.forEach((_,i)=>details(sides[i],time,i));
  if(modern) showDial();
  else drawMoon($('#moon'),time);
  text($('#phase'),w.phase(phaseName(time),Math.round(time.lit*100)));
  notice(time);
  checkExpiry();
  const button = $('#weather');
  button.disabled = time.ms > Date.now()+7*86400000 || time.ms+60000 <= Date.now();
  text(button.querySelector('span'),weather ? w.old : w.forecast);
  text($('#weatherNote'),button.disabled ? w.laterForecast : time.views.every(v=>v.cloud!=null) ? w.weatherActive : w.weatherNote);
  $('.weather').classList.toggle('unavailable',button.disabled);
  otherTimes();
}

function expireForecast(){
  clearTimeout(weatherTimer);
  if(!weather)return;
  const left=remaining(weather);
  if(left){
    weatherTimer=setTimeout(expireForecast,left);
    return;
  }
  weather=null;
  if(!plan)return;
  for(const time of plan.choices)for(const view of time.views)view.cloud=null;
  render();
  if(controller)$('#weather').disabled=true;
}
addEventListener('pageshow',expireForecast);
document.addEventListener('visibilitychange',()=>{ if(!document.hidden)expireForecast(); });

// A suspended tab can wake after the event. Keep its exact minute and label it.
function checkExpiry() {
  clearTimeout(expiry);
  const time = plan && selected();
  if(!time) return false;
  const left = time.ms + 60000 - Date.now();
  if(left > 0) {
    expiry = setTimeout(checkExpiry, Math.min(left,2147480000));
    return false;
  }
  text($('#label'),w.previous);
  notice(time);
  $('#weather').disabled=true;
  text($('#weatherNote'),w.previous);
  return true;
}
addEventListener('pageshow',checkExpiry);
document.addEventListener('visibilitychange',()=>{ if(!document.hidden)checkExpiry(); });

$('#weather').onclick = async () => {
  const request = new AbortController();
  controller = request;
  const button = $('#weather');
  button.disabled = true;
  text(button.querySelector('span'),w.forecastLoading);
  const timer = setTimeout(()=>request.abort(),10000);
  try {
    const next = await getWeather(cities, request.signal);
    if (controller === request) start(shared || picked ? selected().ms : null,next);
  } catch {
    if (controller !== request) return;
    button.disabled = false;
    text(button.querySelector('span'),weather ? w.old : w.forecast);
    text($('#feedback'),weather ? w.cachedForecast : w.forecastFailed);
  } finally { clearTimeout(timer); }
};

function resetCopy() {
  clearTimeout(copyTimer);
  $('#manual').hidden = true;
  text($('#copy span'),w.copy);
  $('#copy i').innerHTML = icon('link');
}

$('#copy').onclick = async () => {
  if(checkExpiry()) { text($('#feedback'),w.previous); return; }
  resetCopy();
  const url = shareURL();
  try {
    await navigator.clipboard.writeText(url);
    text($('#copy span'),w.copied);
    if (['localhost','127.0.0.1'].includes(location.hostname)) text($('#feedback'),w.preview);
    $('#copy i').innerHTML = icon('check');
    copyTimer = setTimeout(resetCopy,2600);
  } catch {
    $('#manual').hidden = false;
    $('#copyField').value = url;
    $('#copyField').select();
  }
};

$('#calendar').onclick = () => {
  if(checkExpiry()) { text($('#feedback'),w.previous); return; }
  const {ms,views} = selected();
  const summary = w.event(...cities.map(c=>c.name));
  const description = cities.map((c,i)=>{
    const {date,clock,offset} = cityDate(ms,c);
    return t('cityLine',{name:c.name,view:w.look(date,t('localTime',{clock,offset}),direction(views[i]),altitude(views[i]))});
  }).join('\n');
  const event = calendar({ms,cities,summary,description,url:shareURL(),now:Date.now()});
  const blob = new Blob([event],{type:'text/calendar;charset=utf-8'});
  const download = document.createElement('a');
  download.href = URL.createObjectURL(blob);
  download.download = 'SameMoon-'+new Date(ms).toISOString().slice(0,10)+'.ics';
  document.body.append(download);
  download.click();
  download.remove();
  setTimeout(()=>URL.revokeObjectURL(download.href),30000);
};

const observe=$('#observe');
const observations=$('#observations');
let liveTimer,compassTimer,liveTime,mode,heading,epoch=0;
function pointArrows() {
  const screen=window.screen.orientation?.angle ?? window.orientation ?? 0;
  observations.querySelectorAll('.pointer').forEach((el,i)=>{
    const angle=relativeBearing(liveTime.views[i].az,heading??0,heading==null?0:screen);
    el.style.transform='rotate('+angle+'deg)';
  });
}
function localViews() {
  if(document.hidden || !observe.open) return;
  const time=mode==='now'?moment(Date.now(),cities):selected();
  if(!time) return;
  liveTime=time;
  observations.replaceChildren();
  for(const [i,city] of cities.entries()){
    const card=document.createElement('section');
    const title=document.createElement('h3');
    text(title,city.name);
    const disc=document.createElement('canvas');
    disc.width=disc.height=220;
    drawMoon(disc,time,localDisc(time.ms,city));
    const caption=document.createElement('p');
    const v=time.views[i];
    const {date,clock,offset}=cityDate(time.ms,city);
    text(caption,w.look(date,t('localTime',{clock,offset}),direction(v),v.alt<0?w.below:altitude(v)));
    card.append(title,disc,caption);
    if(mode==='now' && v.alt>0){
      const pointer=document.createElement('i');
      pointer.className='pointer';
      pointer.dataset.index=i;
      pointer.innerHTML=icon('arrow');
      card.append(pointer);
    } else {
      const empty=document.createElement('i');
      empty.className='pointer';
      empty.hidden=true;
      card.append(empty);
    }
    observations.append(card);
  }
  pointArrows();
}
function compassReading(e) {
  if(!observe.open || mode!=='now' || document.hidden) return;
  const value=Number.isFinite(e.webkitCompassHeading)?e.webkitCompassHeading:
    e.absolute && Number.isFinite(e.alpha)?360-e.alpha:null;
  if(value===null)return;
  clearTimeout(compassTimer);
  heading=value;
  if($('#heading').textContent!==w.compassOn)text($('#heading'),w.compassOn);
  pointArrows();
}
function stopCompass() {
  clearTimeout(compassTimer);
  window.removeEventListener('deviceorientationabsolute',compassReading);
  window.removeEventListener('deviceorientation',compassReading);
  heading=null;
}
$('#compass').onclick=async()=>{
  const handle=++epoch;
  const fail=()=>{
    if(handle!==epoch)return;
    stopCompass();
    text($('#heading'),w.compassOff);
    $('#compass').disabled=false;
    pointArrows();
  };
  try {
    const device=window.DeviceOrientationEvent;
    if(!device) return fail();
    $('#compass').disabled=true;
    text($('#heading'),w.compassWait);
    if(device.requestPermission && await device.requestPermission()!=='granted') return fail();
    if(handle!==epoch)return;
    window.addEventListener('deviceorientationabsolute',compassReading);
    window.addEventListener('deviceorientation',compassReading);
    compassTimer=setTimeout(fail,5000);
  } catch {fail();}
};
function showObservation(kind,copy){
  if(observe.open)return;
  mode=kind;
  text($('#observing'),w[kind]);
  text($('#explanation'),copy);
  text($('#heading'),'');
  $('#compass').hidden=kind!=='now';
  $('#compass').disabled=false;
  observations.replaceChildren();
  observations.classList.toggle('dates',kind==='eclipses');
  observe.showModal();
  observe.scrollTop=0;
  if(kind!=='eclipses') localViews();
  if(kind==='now') liveTimer=setInterval(localViews,30000);
}
observe.onclose=()=>{
  epoch++;
  clearInterval(liveTimer);
  stopCompass();
  mode=null;
};
document.addEventListener('visibilitychange',()=>{ if(!document.hidden && mode==='now') localViews(); });
$('#views').onclick=()=>showObservation('views',w.moonIntro);
$('#now').onclick=()=>showObservation('now',w.nowIntro);
$('#eclipses').onclick=()=>{
  showObservation('eclipses',w.eclipseIntro);
  const events=eclipses(cities,Date.now());
  if(!events.length)text($('#heading'),w.noEclipse);
  for(const {ms} of events){
    const option=btn();
    for(const city of cities){
      const {date,year,clock,offset}=cityDate(ms,city);
      const row=document.createElement('span');
      text(row,t('calendarLine',{city:city.name,date:t('dateWithYear',{date,year}),time:t('localTime',{clock,offset})}));
      option.append(row);
    }
    const action=document.createElement('strong');
    text(action,w.eclipsePick);
    option.append(action);
    option.onclick=()=>{
      observe.close();
      start(ms,cached(cities),true);
    };
    observations.append(option);
  }
};
$('#picture').onclick=()=>{
  const time=selected();
  if(!time)return;
  if(checkExpiry()){ text($('#feedback'),w.previous); return; }
  postcard(cities,time).toBlob(blob=>{
    if(!blob){ text($('#feedback'),w.exportFail);return; }
    const link=document.createElement('a');
    link.download='SameMoon-'+new Date(time.ms).toISOString().slice(0,10)+'.png';
    link.href=URL.createObjectURL(blob);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  },'image/png');
};

function openLink() {
  removed=null;
  const requested = fromHash(all, location.hash, Date.now());
  invalidLink = Boolean(location.hash && !requested);
  cities = requested?.cities ?? ['2988507','5128581'].map(id=>all.get(id));
  start(requested?.pin);
}

function failed() {
  text($('#label'),w.name);
  show($('#absence'),w.failed);
}
let dialCity=0;
async function showDial(){
  const {dial}=await import('./new/dial.mjs');
  if(!selected())return;
  dialCity%=cities.length;
  const city=cities[dialCity];
  const button=$('#dialTurn');
  text($('#viewCity'),t('localDial',{city:city.name}));
  button.ariaLabel=t('changeView',{city:cities[(dialCity+1)%cities.length].name});
  button.onclick=()=>{dialCity++;showDial();};
  dial($('#moon'),selected(),cities,dialCity,localDisc(selected().ms,city));
}
addEventListener('loadout-theme',()=>{if(modern&&selected())showDial();});
text($('#label'),w.loading);
try {
  // A first-time visit needs only two entries to compute a real result. Don't
  // block the Moon on downloading and indexing the entire city directory.
  const pending = fetch('./cities.tsv');
  const initial = !location.hash;
  if(initial) {
    all = readCities('2988507\tParis\t\tFR\t\t48.86\t2.35\tEurope/Paris\n5128581\tNew York\tNew York City\tUS\tNY\t40.71\t-74.01\tAmerica/New_York');
    openLink();
  }
  const data = await pending;
  if (!data.ok) throw Error('cities');
  all = readCities(await data.text());
  loadingCities = false;
  if (!initial || fromHash(all,location.hash,Date.now())?.cities.some((c,i)=>c.id!==cities[i].id)) openLink();
  else {
    for(const side of sides) side.querySelector('.place').disabled=false;
    $('#addCity').disabled=false;
  }
  window.addEventListener('hashchange',openLink);
  if(!modern) new ResizeObserver(()=>drawSky($('#sky'),cities)).observe($('.sky'));
} catch { failed(); }
