const utc = ms => new Date(ms).toISOString().replace(/[-:]/g,'').replace('.000','');
const escape = s => s.replaceAll('\\','\\\\').replaceAll(';','\\;').replaceAll(',','\\,').replaceAll('\n','\\n');

function fold(line) {
  const encode = new TextEncoder();
  let result = '', length = 0;
  for (const char of line) {
    const bytes = encode.encode(char).length;
    if (length + bytes > 75) {
      result += '\r\n ';
      length = 1;
    }
    result += char;
    length += bytes;
  }
  return result;
}

export function calendar({ms,cities,summary,description,url,now}) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SameMoon//Shared sky//EN',
    'BEGIN:VEVENT', 'UID:'+cities.map(c=>c.id).join('-')+'-'+ms+'@samemoon.local',
    'DTSTAMP:'+utc(now).replace(/\.\d{3}/,''), 'DTSTART:'+utc(ms), 'DURATION:PT1M',
    'SUMMARY:'+escape(summary), 'DESCRIPTION:'+escape(description), 'URL:'+url,
    'END:VEVENT', 'END:VCALENDAR',''
  ].map(fold).join('\r\n');
}
