const formats = new Map();
export function local(ms, timeZone) {
  if (!formats.has(timeZone)) {
    formats.set(timeZone, new Intl.DateTimeFormat('en-GB', {
      timeZone, year:'numeric', month:'short', day:'numeric', weekday:'short',
      hour:'2-digit', minute:'2-digit', hourCycle:'h23', timeZoneName:'longOffset'
    }));
  }
  const parts = formats.get(timeZone).formatToParts(ms);
  const p = Object.fromEntries(parts.map(({type,value}) => [type,value]));
  return {
    clock: p.hour + ':' + p.minute,
    date: [p.weekday, p.day, p.month].join(' '),
    year: p.year,
    offset: p.timeZoneName.replace('GMT','UTC')
  };
}
