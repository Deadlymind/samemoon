import { sky, place } from './astro.mjs';
import { cloudAt } from './weather.mjs';

export const minute = 60000;
const day = 1440 * minute;
const week = 7 * day;
const rad = Math.PI / 180;
const clamp = x => Math.max(0, Math.min(x, 1));

function phase({sun, moon}) {
  const delta = (moon.lon - sun.lon + 360) % 360;
  const projection = Math.cos(delta * rad) * Math.cos(moon.lat * rad);
  const elongation = Math.acos(projection);
  const incidence = Math.atan2(sun.km * Math.sin(elongation), moon.km - sun.km * projection);
  return { lit: (1 + Math.cos(incidence)) / 2, waxing: delta < 180 };
}

export function moment(ms, cities, weather) {
  const bodies = sky(ms);
  const views = cities.map(city => {
    const {alt, az} = place(bodies.moon, bodies.rotation, city);
    const sun = place(bodies.sun, bodies.rotation, city).alt;
    return {alt, az, sun, cloud: cloudAt(weather, city.id, ms)};
  });
  return {ms, views, ...phase(bodies)};
}

function rank(event, start) {
  const {ms, views, lit} = event;
  const darker = Math.min(...views.map(v=>v.sun));
  const lighter = Math.max(...views.map(v=>v.sun));
  const altitude = Math.min(...views.map(v=>v.alt));
  const covers = views.map(v=>v.cloud);
  const clouds = covers.includes(null) ? 0
    : 1.1 * Math.max(...covers) + 0.3 * Math.min(...covers);
  const dark = s => clamp((4 - s) / 16);
  return 65 * dark(lighter) + 25 * dark(darker) + (lighter <= -9 ? 22 : 0)
    + 38 * clamp((altitude - 10) / 45) + (lighter > -3 ? 48 : 22) * lit
    - clouds - 3 * (ms-start) / day + (ms % (minute * 5) === 0 ? 0.75 : 0);
}

const visible = time => time.views.every(view => view.alt >= 10);

// A missed minute can only be skipped when the lower Moon could not yet
// reach 10°. 0.30° per minute safely exceeds the Earth's rotation plus
// lunar motion with topocentric parallax, including at the horizon.
function skip(height) {
  return minute * Math.max(1, Math.floor((10-height) / 0.30));
}

function findNext(start, cities) {
  const end = start + 19 * 365.25 * day;
  for (let ms = start; ms < end;) {
    const bodies = sky(ms);
    let height = 90;
    for (const city of cities) height=Math.min(height,place(bodies.moon,bodies.rotation,city).alt);
    if (height >= 10) return ms;
    ms += skip(height);
  }
  return null;
}

function tooFar([a,b]) {
  const x = a.lat * rad, y = b.lat * rad;
  const dot = Math.sin(x)*Math.sin(y) + Math.cos(x)*Math.cos(y)*Math.cos((a.lon-b.lon)*rad);
  // The two 80-degree cones to the sky cannot intersect.
  return dot < Math.cos(160*rad);
}

// Prioritise separate nights. When only one or two short windows exist,
// still offer distinct times inside them.
function choose(candidates, pinned) {
  const choices = pinned ? [pinned] : [];
  for (const gap of [16 * 60, 60, 10, 1]) {
    if (choices.length === 3) break;
    for (const item of candidates) {
      if (choices.every(t => Math.abs(item.ms - t.ms) >= gap*minute)) choices.push(item);
      if (choices.length === 3) break;
    }
  }
  return choices;
}

export function plan({cities, now, weather, pin}) {
  const start = Math.ceil(now/minute)*minute;
  if (cities.some((a,i)=>cities.slice(i+1).some(b=>tooFar([a,b])))) return {state:'far', choices:[]};
  const first = findNext(start, cities);
  if (!first) return {state:'none', choices:[]};
  const later = first >= now + week;
  const end = later ? first + week : now + week;
  const candidates = [];
  for (let ms = first; ms < end;) {
    const time = moment(ms, cities, weather);
    const height = Math.min(...time.views.map(v=>v.alt));
    if (height >= 10) {
      time.score = rank(time, first);
      candidates.push(time);
    }
    ms += skip(height);
  }
  candidates.sort((a,b) => b.score-a.score);
  const fixed = pin ? moment(pin, cities, weather) : null;
  const invalid = fixed && !visible(fixed);
  const choices = choose(candidates, invalid ? null : fixed);
  return {choices, state:later ? 'later' : 'week', first, invalid, best:candidates[0].ms};
}
