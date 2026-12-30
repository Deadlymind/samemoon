import {locale} from './words.mjs';
const formats=new Map();
export function local(ms,timeZone){
 if(!formats.has(timeZone)){
   const code=locale==='en'?'en-GB':locale;
   const formatter=style=>new Intl.DateTimeFormat(code,{timeZone,calendar:'gregory',...style});
   formats.set(timeZone,{
    date:formatter({weekday:'short',month:'short',day:'numeric'}),
    year:formatter({year:'numeric'}),
    clock:formatter({hour:'2-digit',minute:'2-digit',hourCycle:'h23'}),
    offset:new Intl.DateTimeFormat('en-GB',{timeZone,timeZoneName:'longOffset'})
   });
 }
 const f=formats.get(timeZone);
 return {date:locale==='en'?f.date.format(ms).replace(',',''):f.date.format(ms),year:f.year.formatToParts(ms).find(p=>p.type==='year').value,clock:f.clock.format(ms),
 offset:f.offset.formatToParts(ms).find(p=>p.type==='timeZoneName').value.replace('GMT','UTC')};
}
