import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { sky, place } from '../src/astro.mjs';
import { local } from '../src/time.mjs';
import { sites, first, step } from './sites.mjs';

assert.equal(new Set(sites.map(site => site[0])).size, 8);
for (const target of ['moon', 'sun']) {
  let count = 0, altMax = 0, azMax = 0;
  for (const [i, [name, lat, lon]] of sites.entries()) {
    const file = new URL('./fixtures/' + i + '-' + target + '.json', import.meta.url);
    const { result, signature } = JSON.parse(readFileSync(file));
    assert.equal(signature.source, 'NASA/JPL Horizons API');
    assert.match(result, /NO \(AIRLESS\)/);
    assert.ok(result.includes(target === 'moon' ? 'Moon (301)' : 'Sun (10)'));
    const [, east, north] = result.match(/Center geodetic\s+: ([-\d.]+), ([-\d.]+),/);
    assert.ok(Math.abs((Number(east)-lon+180)%360-180) < 1e-6);
    assert.equal(Number(north), lat);
    const rows = result.split('$$SOE')[1].split('$$EOE')[0].trim().split('\n');
    assert.equal(rows.length, 30);
    for (const [j, row] of rows.entries()) {
      const [date,,, az, alt] = row.trim().split(',');
      const ms = first + j*step;
      assert.equal(Date.parse(date.replaceAll('-', ' ')+' UTC'), ms);
      assert.equal(new Date(ms).getUTCFullYear(), 2027);
      const at = sky(ms);
      const actual = place(at[target], at.rotation, {lat,lon});
      const altError = Math.abs(actual.alt - Number(alt));
      const azError = Math.abs((actual.az - Number(az) + 540) % 360 - 180);
      const label = [name, target, date].join(' ');
      assert.ok(altError <= 0.5, label+' elevation error '+altError);
      // Check every direction, including Moon above 80° and below horizon.
      assert.ok(azError <= 1, label+' azimuth error '+azError);
      altMax = Math.max(altMax, altError);
      azMax = Math.max(azMax, azError);
      count++;
    }
  }
  assert.equal(count, 240);
  console.log(target, count, 'max errors: elevation',altMax.toFixed(5),'azimuth',azMax.toFixed(5));
}

const changes = [
  ['Europe/Paris','03-28T01:00','01:59 +01:00','03:00 +02:00'],
  ['Europe/Paris','10-31T01:00','02:59 +02:00','02:00 +01:00'],
  ['America/New_York','03-14T07:00','01:59 -05:00','03:00 -04:00'],
  ['America/New_York','11-07T06:00','01:59 -04:00','01:00 -05:00'],
  ['America/Anchorage','03-14T11:00','01:59 -09:00','03:00 -08:00'],
  ['America/Anchorage','11-07T10:00','01:59 -08:00','01:00 -09:00'],
  ['Australia/Sydney','04-03T16:00','02:59 +11:00','02:00 +10:00'],
  ['Australia/Sydney','10-02T16:00','01:59 +10:00','03:00 +11:00'],
  ['Australia/Lord_Howe','04-03T15:00','01:59 +11:00','01:30 +10:30'],
  ['Australia/Lord_Howe','10-02T15:30','01:59 +10:30','02:30 +11:00']
];
for (const [zone, instant, before, after] of changes) {
  const ms = Date.parse('2027-'+instant+'Z');
  for (const [time, expected] of [[ms-60000,before],[ms,after]]) {
    const {clock, offset} = local(time, zone);
    assert.equal(clock+' '+offset.slice(3), expected, zone+' '+instant);
  }
}
console.log(changes.length*2,'correct clock readings across',changes.length,'2027 DST transitions');
