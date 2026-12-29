// One-time capture utility. No tests or app code import it.
import { existsSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { sites } from './sites.mjs';
for (const [i, [name, lat, lon]] of sites.entries()) {
  for (const [target, id] of [['moon',301],['sun',10]]) {
    const path = new URL('./fixtures/' + i + '-' + target + '.json', import.meta.url);
    if (existsSync(path)) continue;
    const query = new URLSearchParams({
      format: 'json', COMMAND: String(id), OBJ_DATA:'NO', EPHEM_TYPE:'OBSERVER',
      CENTER:"'coord@399'", COORD_TYPE:'GEODETIC', SITE_COORD: "'" + lon + ',' + lat + ",0'",
      START_TIME:"'2027-01-01 03:17'", STOP_TIME:"'2027-12-31 23:59'", STEP_SIZE:"'295 h'",
      QUANTITIES:"'4'", APPARENT:'AIRLESS', CSV_FORMAT:'YES', EXTRA_PREC:'YES'
    });
    const url = 'https://ssd.jpl.nasa.gov/api/horizons.api?' + query.toString().replaceAll('+','%20');
    const response = await fetch(url, { headers: {
      'User-Agent':'SameMoon/1.0 (reference capture; https://github.com/Deadlymind)'
    }, signal: AbortSignal.timeout(7000) });
    if (!response.ok) throw Error('JPL HTTP ' + response.status);
    const data = await response.json();
    if (data.error || !data.result.includes('$$EOE')) throw Error(data.error ?? data.result);
    console.log(name, target, data.signature);
    writeFileSync(path, JSON.stringify({url, ...data}, null, 2) + '\n');
    await wait(400);
  }
}
