import { words as w, translate } from './en.mjs';
import { readCities, findCities, makeHash, fromHash } from './cities.mjs';
import { getWeather, cached } from './weather.mjs';
import { calendar } from './calendar.mjs';
import { local } from './time.mjs';
import { icon } from './icons.mjs';
import { drawMoon, drawSky } from './drawing.mjs';

const $ = selector => document.querySelector(selector);
const sides = [$('#first'), $('#second')];
const picker = $('#picker'), query = $('#query'), list = $('#cities');
const region = new Intl.DisplayNames(['en'], {type:'region'});
const country = c => [c.region, region.of(c.country)].filter(Boolean).join(', ');
const cityDate = (time, city) => local(time, city.zone);
const btn = () => document.createElement('button');
const text = (node, value) => { node.textContent = value };
const show = (node,value) => { text(node,value); node.hidden = !value };
const direction = v => w.directions[Math.round(v.az/22.5)%16]+' '+Math.round(v.az)%360+'°';
const altitude = v => w.high(Math.round(v.alt));
const condition = v => w.sky[v.sun <= -9 ? 0 : v.sun < 0 ? 1 : 2]
  + (v.cloud == null ? '' : ' · '+w.cloud(Math.round(v.cloud)));
const phaseName = ({lit,waxing}) => w.phases[
  lit < 0.01 ? 0 : lit > 0.99 ? 4 : (waxing ? 1 : 7)
  + (waxing ? 1 : -1)*(lit < 0.47 ? 0 : lit < 0.53 ? 1 : 2)
];

let all, cities, plan, choice, changing, weather, controller, worker, copyTimer;
let invalidLink = false, shared = false, expiry;
let loadingCities = true;
const selected = () => plan.choices[choice];

translate();
document.title = w.title;
query.placeholder = w.search;
for (const [i, side] of sides.entries()) {
  side.append($('#city').content.cloneNode(true));
  const button = side.querySelector('button');
  button.disabled = true;
  button.onclick = () => {
    changing = i;
    query.value = '';
    matches();
    picker.showModal();
    query.focus();
  };
}
for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
$('#help').onclick = () => $('#about').showModal();
$('#help').hidden = false;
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
    if (cities[changing].id === city.id) option.setAttribute('aria-current','true');
    list.append(option);
  }
  list.scrollTop = 0;
}
query.oninput = matches;
picker.onkeydown = event => {
  if (event.isComposing || !list.children.length) return;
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
  picker.close();
  if (cities[changing].id === city.id) return;
  if (cities[1-changing].id === city.id) cities.reverse();
  else cities[changing] = city;
  invalidLink = false;
  start(null, cached(cities), true);
};

function showCities() {
  $('.sides').hidden = false;
  $('.dawn').setAttribute('hidden','');
  for (const [i,side] of sides.entries()) {
    const button = side.querySelector('.place');
    const city = cities[i];
    text(button.querySelector('span'),city.name);
    button.setAttribute('aria-label',w.choose(city.name,country(city)));
    button.title = city.name + ', ' + country(city);
    button.disabled = loadingCities;
    side.querySelector('.details').hidden = true;
  }
  drawSky($('#sky'),cities);
}

function start(pin,forecast = cached(cities), remember = false) {
  clearTimeout(expiry);
  controller?.abort();
  controller = null;
  worker?.terminate();
  weather = forecast;
  shared = Boolean(pin);
  choice = 0;
  plan = null;
  resetCopy();
  showCities();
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
  text(detail.querySelector('.date'),date + ' ' + year);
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
      return c.name+' ('+d.date+' '+d.year+')';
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
  sides.forEach((side,i)=>details(side,time,i));
  drawMoon($('#moon'),time);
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
    if (controller === request) start(shared || choice!==0 ? selected().ms : null,next);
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
  const url = location.href;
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
    return c.name+' · '+w.look(date,clock+' '+offset,direction(views[i]),altitude(views[i]));
  }).join('\n');
  const event = calendar({ms,cities,summary,description,url:location.href,now:Date.now()});
  const blob = new Blob([event],{type:'text/calendar;charset=utf-8'});
  const download = document.createElement('a');
  download.href = URL.createObjectURL(blob);
  download.download = 'SameMoon-'+new Date(ms).toISOString().slice(0,10)+'.ics';
  document.body.append(download);
  download.click();
  download.remove();
  setTimeout(()=>URL.revokeObjectURL(download.href),30000);
};

function openLink() {
  const requested = fromHash(all, location.hash, Date.now());
  invalidLink = Boolean(location.hash && !requested);
  cities = requested?.cities ?? ['2988507','5128581'].map(id=>all.get(id));
  start(requested?.pin);
}

function failed() {
  text($('#label'),w.name);
  show($('#absence'),w.failed);
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});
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
  else for(const side of sides) side.querySelector('.place').disabled=false;
  window.addEventListener('hashchange',openLink);
  new ResizeObserver(()=>drawSky($('#sky'),cities)).observe($('.sky'));
} catch { failed(); }
