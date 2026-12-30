import {drawMoon,drawSky} from './drawing.mjs';
import {localDisc} from './horizon.mjs';
import {local} from './time.mjs';
import {words as w,t} from './words.mjs';

export function postcard(cities,time) {
  const canvas=document.createElement('canvas');
  canvas.width=1200;
  canvas.height=cities.length>2?1540:970;
  const ctx=canvas.getContext('2d');
  const sky=document.createElement('canvas');
  Object.defineProperties(sky,{clientWidth:{value:1200},clientHeight:{value:canvas.height}});
  drawSky(sky,cities);
  ctx.drawImage(sky,0,0,canvas.width,canvas.height);
  ctx.textAlign='center';
  ctx.fillStyle='#ffeed1';
  ctx.font='58px Georgia, serif';
  ctx.fillText(w.name,600,101);
  for (const [i,c] of cities.entries()) {
    const moon=document.createElement('canvas');
    moon.width=moon.height=300;
    drawMoon(moon,time,localDisc(time.ms,c));
    const x=i%2?870:330, y=i<2?146:724;
    ctx.drawImage(moon,x-123,y,246,246);
    const {date,clock,offset,year}=local(time.ms,c.zone);
    ctx.fillStyle='#fff';
    ctx.font='bold 44px system-ui';
    ctx.fillText(c.name,x,y+313,510);
    ctx.font='100px Georgia,serif';
    ctx.fillText(clock,x,y+418);
    ctx.fillStyle='#fff1d4';
    ctx.font='34px system-ui';
    ctx.fillText(t('dateWithYear',{date,year}),x,y+478,510);
    ctx.font='29px system-ui';
    ctx.fillText(offset,x,y+524,500);
  }
  return canvas;
}
