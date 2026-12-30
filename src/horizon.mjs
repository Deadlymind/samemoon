import { sky, place } from './astro.mjs';
const rad = Math.PI / 180;
const minute = 60000;
const day = 1440*minute;
const sin = x=>Math.sin(x*rad), cos = x=>Math.cos(x*rad);

// Projection onto the sky, as seen facing the Moon. Increasing azimuth
// points right and increasing altitude points up (negative canvas y).
export function projected(moon, source) {
  const delta=source.az-moon.az;
  const right=cos(source.alt)*sin(delta);
  const up=sin(source.alt)*cos(moon.alt)-cos(source.alt)*sin(moon.alt)*cos(delta);
  return Math.atan2(-up,right);
}
export function localDisc(ms, city) {
  const bodies=sky(ms);
  const moon=place(bodies.moon,bodies.rotation,city);
  const sun=place(bodies.sun,bodies.rotation,city);
  // Use the ecliptic pole as a visual reference for the painted texture.
  const pole=place({ra:270,dec:66.56,km:1e15},bodies.rotation,city);
  return {light:projected(moon,sun),rotation:projected(moon,pole)+Math.PI/2};
}
export function relativeBearing(az,heading,screen=0) {
  return ((az-heading-screen+540)%360+360)%360-180;
}

// Use the conical cross-section of the Earth's umbra at the Moon, in km.
// Small grazing events are deliberately left out. Estimates, never contacts.
export function shadow(ms) {
  const {sun,moon}=sky(ms);
  const alignment=-cos(moon.lon-sun.lon)*cos(moon.lat);
  if(alignment<=0) return -Infinity;
  const axisDistance=moon.km*alignment;
  const separation=moon.km*Math.sqrt(Math.max(0,1-alignment*alignment));
  const umbra=6378.137-axisDistance*(695700-6378.137)/sun.km;
  return (umbra+1737.4-separation)/(2*1737.4);
}

export function eclipses(cities,now,limit=3) {
  const results=[];
  const start=Math.ceil(now/minute)*minute;
  // Bracket successive full Moons, then search their neighbourhoods at
  // one-minute resolution. Keep the deepest jointly visible instant only.
  const phase=ms=>{const {moon,sun}=sky(ms);return (moon.lon-sun.lon+360)%360};
  let before=phase(start-2*day);
  for(let ms=start-day;ms<start+3652*day && results.length<limit;ms+=day){
    const after=phase(ms);
    if(before<180 && after>=180){
      let lo=ms-day,hi=ms;
      for(let i=0;i<12;i++){
        const mid=(lo+hi)/2;
        if(phase(mid)<180)lo=mid;else hi=mid;
      }
      if(Math.abs(sky(hi).moon.lat)<1.7){
        let best=0.055,when;
        for(let t=Math.max(start,Math.round(hi/minute)*minute-210*minute);t<hi+210*minute;t+=minute){
          const depth=shadow(t);
          if(depth<=best)continue;
          const {moon,rotation}=sky(t);
          if(cities.every(c=>place(moon,rotation,c).alt>=10)){
            best=depth;when=t;
          }
        }
        if(when) results.push({ms:when,depth:best});
      }
    }
    before=after;
  }
  return results;
}
