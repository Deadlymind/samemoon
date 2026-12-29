const key = 'samemoon-clouds-v1';
const ttl = 6 * 3600000;

export function cloudAt(weather, id, ms) {
  if (!weather) return null;
  const hour = Math.round(ms/3600000) * 3600;
  return weather.values[id]?.[hour] ?? null;
}

export function cached(cities) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (!data || !(Date.now() >= data.at && Date.now() - data.at < ttl)) return null;
    if (cities.every(city => Number.isFinite(cloudAt(data,city.id,Date.now())))) return data;
  } catch { /* Storage may be unavailable. */ }
  return null;
}

export function parseForecast(data, cities, at) {
  if (!Array.isArray(data) || data.length !== 2) throw Error('forecast');
  const values = {};
  cities.forEach(({id}, i) => {
    const {time, cloud_cover:cloud} = data[i].hourly;
    if (!Array.isArray(time) || !Array.isArray(cloud) || time.length !== cloud.length) throw Error('hourly');
    values[id] = {};
    for (const [j, t] of time.entries()) {
      const c = cloud[j];
      if (Number.isFinite(t) && Number.isFinite(c) && c >= 0 && c <= 100) values[id][t] = c;
    }
    if (!Object.keys(values[id]).length) throw Error('clouds');
  });
  return {at, values};
}

export async function getWeather(cities, signal) {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: cities.map(c=>c.lat).join(','), longitude: cities.map(c=>c.lon).join(','),
    hourly:'cloud_cover', timeformat:'unixtime', forecast_days:8
  });
  const response = await fetch(url, {signal, credentials:'omit', referrerPolicy:'no-referrer'});
  if (!response.ok) throw Error('weather');
  const data = parseForecast(await response.json(), cities, Date.now());
  if (!cities.every(c => cloudAt(data, c.id, data.at) != null)) throw Error('dates');
  try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* In memory only. */ }
  return data;
}
