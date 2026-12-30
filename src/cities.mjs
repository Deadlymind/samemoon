const fold = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ø','o').trim();
const popular = '2988507 5128581 2643743 1850147 2147714 3369157 5368361 2950159 2193733 3435910 1880252 1261481 3413829 3133895 3448439 184745 1819729 5879400'.split(' ');

export function readCities(tsv) {
  const cities = new Map();
  for (const line of tsv.trim().split(/\r?\n/)) {
    const [id,name,alias,country,region,lat,lon,zone] = line.split('\t');
    // Retain the old identifier for links, but don't offer the duplicate record.
    const duplicate = id==='7259466';
    const label = duplicate ? 'Redford' : name;
    cities.set(id,{id,name:label,country,region,lat:+lat,lon:+lon,zone,key:fold(label),alias:fold(alias),duplicate});
  }
  return cities;
}

export function findCities(cities, input) {
  const term = fold(input);
  if (!term) return popular.map(id=>cities.get(id)).filter(Boolean);
  const exact = [], starts = [], contains = [];
  for (const city of cities.values()) {
    if (city.duplicate) continue;
    const {key,alias} = city;
    if (key === term || alias === term) exact.push(city);
    else if (key.startsWith(term) || alias.startsWith(term)) starts.push(city);
    else if (key.includes(term) || alias.includes(term)) contains.push(city);
  }
  return [...exact, ...starts, ...contains].slice(0,60);
}

export function fromHash(cities, hash, now) {
  // Preserve all two-city links. Separate group IDs with dots so an
  // eight-digit time can never be confused with another city's ID.
  const match = hash.match(/^#(\d{1,9}-\d{1,9}|\d{1,9}(?:\.\d{1,9}){2,3})(?:-(\d{8}))?$/);
  if(!match) return null;
  const ids=match[1].split(/[.-]/);
  if(new Set(ids).size!==ids.length) return null;
  const pair = ids.map(id=>cities.get(id));
  if (!pair.every(Boolean)) return null;
  const pin = match[2] ? +match[2]*60000 : null;
  if (pin !== null && (pin < Date.UTC(2025,0,1) || pin > now+20*366*86400000)) return null;
  return {cities:pair,pin};
}

export function makeHash(cities, ms) {
  const ids = cities.map(c=>c.id).join(cities.length===2?'-':'.');
  return '#' + ids + (ms ? '-' + ms / 60000 : '');
}
