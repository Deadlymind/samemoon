// A painted lunar globe, with relief lit from the Sun's local direction.
// The dark volcanic plains are placed by hand. This is not a survey map.
const size=652, half=size/2, tau=2*Math.PI;
const seas=[
  [-.58,-.19,.265,.29],[-.73,.17,.116,.28],[-.34,-.405,.27,.24],
  [-.375,-.51,.25,.127],[-.61,-.535,.175,.125],[-.245,.094,.215,.175],
  [-.12,-.043,.135,.199],[-.535,.327,.128,.129],[-.11,.27,.089,.066],
  [.259,-.314,.192,.191],[.445,-.115,.223,.158],[.317,-.05,.118,.126],
  [.589,.128,.127,.126],[.414,.284,.074,.07],[.796,-.308,.111,.125],
  [.093,-.668,.243,.056],[-.009,-.63,.27,.054],[-.767,-.076,.142,.25]
];
let terrain;
function landscape(){
  let seed=7117;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const count=size*size;
  const height=new Float32Array(count);
  const colour=new Float32Array(count);
  const noise=new Float32Array(count);
  for(const step of [64,32,16,8,4,2,1]){
    const d=Math.ceil(size/step)+1;
    const field=Float32Array.from({length:d*d},()=>random()-.5);
    for(let y=0;y<size;y++){
      const row=Math.floor(y/step)*d,fy=(y%step)/step;
      for(let x=0;x<size;x++){
        const fx=(x%step)/step;
        const i=row+Math.floor(x/step);
        const v=(field[i]*(1-fx)+field[i+1]*fx)*(1-fy)+(field[i+d]*(1-fx)+field[i+d+1]*fx)*fy;
        noise[y*size+x]+=v;
        height[y*size+x]+=v*(step>8?.26:.13);
      }
    }
  }
  for(let i=0;i<count;i++){
    const x=(i%size-half)/half, y=(Math.floor(i/size)-half)/half;
    let mask=0;
    if(x*x+y*y>1)continue;
    if(y<.57) for(const [cx,cy,rx,ry] of seas) {
      const a=(x-cx)/rx,b=(y-cy)/ry;
      mask=Math.max(mask,1-a*a-b*b);
    }
    const plain=Math.min(1,Math.max(0,(mask+noise[i]*.24-.13)*3.7));
    colour[i]=(1-.32*plain)*(.84+noise[i]*.12+(random()-.5)*.134);
    height[i]*=1-.62*plain;
  }
  function crater(x,y,r,strength){
    const outer=Math.ceil(r*1.42);
    for(let b=-outer;b<=outer;b++)for(let a=-outer;a<=outer;a++){
      const i=(y+b)*size+(x+a);
      if(x+a<0||x+a>=size||i<0||i>=count)continue;
      const d=Math.sqrt(a*a+b*b)/r;
      if(d>=1.42)continue;
      const ring=Math.max(0,1-Math.abs(d-1)*4.2);
      const hollow=Math.max(0,1-d*d);
      height[i]+=strength*(.25*ring-hollow*.52+Math.max(0,1-d*4)*.3);
      colour[i]+=strength*(.09*ring-.025*hollow);
    }
  }
  for(let j=0;j<11000;j++){
    const x=Math.floor(random()*size),y=Math.floor(random()*size);
    const i=y*size+x;
    if(colour[i]<.68&&random()<.74)continue;
    const r=1.05+random()**5*7.5;
    crater(x,y,r,.38+random()*.67);
  }
  for(const [x,y,r] of [[-.187,.68,.025],[-.31,-.16,.027],[-.608,-.34,.014],[.54,.403,.016]]){
    const cx=Math.floor((x+1)*half),cy=Math.floor((y+1)*half);
    for(let j=0;j<56;j++){
      const a=random()*tau,dx=Math.cos(a),dy=Math.sin(a),len=random()*size*.37;
      for(let k=0;k<len;k++){
        const index=Math.round(cx+k*dx+(random()-.5)*3)+size*Math.round(cy+k*dy+(random()-.5)*3);
        colour[index]+=.12*(1-k/len);
      }
    }
    crater(cx,cy,r*half,1.5);
  }
  return {height,colour};
}

function globe(lit,{light,rotation}){
  const {height,colour}=terrain??=landscape();
  const surface=document.createElement('canvas');
  surface.width=surface.height=size;
  const ctx=surface.getContext('2d');
  const pixels=ctx.createImageData(size,size);
  const zLight=lit*2-1;
  const strength=Math.sqrt(Math.max(0,1-zLight*zLight));
  const dx=strength*Math.cos(light-rotation),dy=strength*Math.sin(light-rotation);
  for(let i=0;i<size*size;i++) {
    const x=(i%size-half+.5)/half,y=(Math.floor(i/size)-half+.5)/half;
    const r=x*x+y*y;
    if(r>=1)continue;
    const z=Math.sqrt(1-r);
    const l=dx*x+dy*y+zLight*z;
    const relief=(height[i-1]-height[i+1])*dx+(height[i-size]-height[i+size])*dy;
    const direct=Math.max(0,Math.min(1,.47+(l+(relief||0)*.14)*19));
    const sun=Math.pow(Math.max(0,l),.27);
    const v=colour[i]*(29+direct*(115+148*sun+(relief||0)*105))*(.77+.23*z);
    pixels.data[4*i]=v+6*direct;
    pixels.data[4*i+1]=v+2;
    pixels.data[4*i+2]=v+7-10*direct;
    pixels.data[4*i+3]=Math.min(255,(1-r)*half*200);
  }
  ctx.putImageData(pixels,0,0);
  return surface;
}

export function dial(canvas,time,cities,active,orientation){
  const ctx=canvas.getContext('2d'), s=canvas.width;
  ctx.clearRect(0,0,s,s);
  ctx.save();ctx.translate(s/2,s/2);ctx.scale(.943,.943);
  const dark=document.documentElement.dataset.theme==='dark';
  const ink=dark?'#f0f3f6':'#141519', rule=dark?'#52545b':'#ccced2',red=dark?'#ff8672':'#d3341c';
  const ring=(r,c,width=1.6)=>{
    ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke();
  };
  ring(416,rule);ring(366,rule);
  for(let i=0;i<120;i++){
    ctx.rotate(tau/120);
    ctx.strokeStyle=i%10===0?ink:rule;
    ctx.lineWidth=i%10===0?3:1.8;
    ctx.beginPath();ctx.moveTo(0,-416);ctx.lineTo(0,i%10===0?-386:-405);ctx.stroke();
  }
  ctx.save();
  ctx.rotate(orientation.rotation);
  ctx.drawImage(globe(time.lit,orientation),-half,-half);
  ctx.restore();
  ctx.strokeStyle=red;ctx.fillStyle=red;ctx.lineWidth=4;
  for(const [i,v] of time.views.entries()){
    ctx.save();ctx.rotate(v.az*tau/360);
    ctx.beginPath();ctx.moveTo(0,-445);ctx.lineTo(0,-371);ctx.stroke();
    ctx.beginPath();ctx.arc(0,-416,i===active?15:11,0,tau);ctx.fill();
    if(i===active)ringAtMarker();
    ctx.restore();
  }
  function ringAtMarker(){
    ctx.translate(0,-416);ring(24,red,2);
  }
  ctx.fillStyle=ink;
  ctx.font='550 32px Geist, sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  for(const [x,y,angle] of [[0,-472,0],[463,0,90],[0,472,180],[-462,0,270]]){
    if(time.views.some(v=>Math.abs(Math.sin((v.az-angle)*Math.PI/360))<.049))continue;
    ctx.fillText(new Intl.NumberFormat(document.documentElement.lang).format(angle)+'°',x,y,68);
  }
  ctx.restore();
}
