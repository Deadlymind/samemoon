const pack=await globalThis.loadoutWords;
const table=pack?.words||(await import('./en.mjs')).english;

export const locale=pack?.lang||'en';
const preview=typeof location!=='undefined' && new URL(location.href).searchParams.get('pseudo')==='1';
const number = new Intl.NumberFormat(locale);
const list = new Intl.ListFormat(locale);
const pluralRules = new Intl.PluralRules(locale);
const phrase = s => preview?'⟦'+s+'⟧':s;
const marked=Object.fromEntries(Object.entries(table).map(([key,value])=>
  [key,Array.isArray(value)?value.map(phrase):phrase(value)]));
export function t(key,slots={}) {
  const pattern=marked[key];
  if(typeof pattern!=='string')throw Error('Unknown phrase '+key);
  return pattern.replace(/\{(\w+)\}/gu,(_,slot)=>{
    if(!Object.hasOwn(slots,slot))throw Error('Missing '+slot+' in '+key);
    const v=slots[slot];
    const value=typeof v==='number'?number.format(v):String(v);
    return /^(ar|ur)$/.test(locale) && (typeof v==='number'||['offset','clock','angle','pct'].includes(slot))?'\u2066'+value+'\u2069':value;
  });
}
export function plural(key,count,slots={}) {
  const form=key+'_'+pluralRules.select(count);
  return t(Object.hasOwn(marked,form)?form:key+'_other',{...slots,count});
}
export const words={
  ...marked,
  remove:name=>t('remove',{name}), choose:(name,region)=>t('choose',{name,region}),
  first:(...dates)=>t('first',{dates:list.format(dates)}),
  event:(...names)=>t('event',{cities:list.format(names)}),
  high:angle=>t('high',{angle}), cloud:pct=>t('cloud',{pct}),
  phase:(label,pct)=>t('phase',{label,pct}),
  look:(date,time,dir,height)=>t('look',{date,time,dir,height})
};

export function translate() {
  for(const [attribute,prop] of [['text','textContent'],['label','aria-label'],['alt','alt'],['title','title'],['content','content']]) {
    document.querySelectorAll('[data-'+attribute+']').forEach(el=>{
      const value=t(el.dataset[attribute]);
      if(prop==='textContent')el.textContent=value;
      else el.setAttribute(prop,value);
    });
  }
  globalThis.loadoutShow?.();
}
