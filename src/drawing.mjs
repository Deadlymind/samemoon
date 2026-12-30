// Hand-built night illustration. Every seed is stable so resizing or choosing
// a different moment does not move the stars or switch lights in the city.
function random(seed) {
  return () => {
    seed = Math.imul(seed,1664525) + 1013904223 >>> 0;
    return seed / 4294967296;
  };
}

function gradient(ctx, height, colors) {
  const value = ctx.createLinearGradient(0,0,0,height);
  for (const [stop,color] of colors) value.addColorStop(stop,color);
  return value;
}

function sparkle(ctx,x,y,r) {
  ctx.beginPath();
  ctx.moveTo(x,y-r*1.5);
  ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.quadraticCurveTo(x,y,x,y+r*1.5);
  ctx.quadraticCurveTo(x,y,x-r,y);
  ctx.quadraticCurveTo(x,y,x,y-r*1.5);
  ctx.fill();
}

function stars(ctx,w,h) {
  const rand = random(21);
  for(let i=0;i<w*h/1750;i++){
    const x = rand()*w, y = (rand()**1.25)*h*0.87;
    const r = rand()**3*1.2+0.3;
    ctx.globalAlpha = 0.25 + rand()*0.55;
    ctx.fillStyle = i%4 ? '#e4e5ff' : '#ffceb3';
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff8dd';
  for (const [x,y,r] of [[0.053,0.18,4],[0.14,0.08,2],[0.38,0.22,3],[0.625,0.37,5],[0.935,0.19,3],[0.89,0.54,4],[0.341,0.54,5],[0.922,0.105,1.8],[0.073,0.44,2]]) {
    if (w < 760 && x > .12 && x < .88) continue;
    ctx.globalAlpha = 0.82;
    sparkle(ctx,x*w,y*h,r);
  }
  ctx.globalAlpha = 1;
}

function clouds(ctx,w,h) {
  const rand = random(317);
  for (let i=0;i<38;i++) {
    const x = rand()*w, y = h*(0.81+rand()*0.15);
    const r = 14+rand()*0.12*w;
    ctx.fillStyle = i%3 ? '#ffd9d419' : '#5e428625';
    ctx.beginPath();
    ctx.moveTo(x-r,y);
    const tall = 2+rand()*8;
    ctx.bezierCurveTo(x-r/2,y-1,x-r/3,y-tall,x,y-tall);
    ctx.bezierCurveTo(x+r/3,y-tall,x+r/5,y-1,x+r,y-1);
    ctx.lineTo(x-r,y);
    ctx.fill();
  }
}

function windows(ctx,rand,x,y,w,h,step,alpha) {
  for (let i=x+2;i<x+w-2;i+=step) {
    for (let j=y+3;j<y+h-3;j+=step+1) {
      if (rand()>0.36) continue;
      ctx.globalAlpha=alpha*(0.4+0.6*rand());
      ctx.fillStyle = rand()<0.73 ? '#ffcb96' : '#a9affd';
      ctx.fillRect(i,j,step*0.43,step*0.45);
    }
  }
  ctx.globalAlpha=1;
}

function town(ctx,w,base,scale,cities) {
  const rand = random(Number(cities[0].id)+Number(cities[1].id));
  // Keep the centre low to open a view across the water.
  for (const [depth,color] of [[0,'#806598'],[1,'#4a4077'],[2,'#27265a']]) {
    for (let x=0;x<w;) {
      const distance = Math.abs(2*x/w-1);
      const edge = Math.pow(distance,1.2);
      const tall = x > w/2;
      const h = (8 + (2-depth)*7 + rand()*11 + edge*(24+rand()*(tall?66:36)))*scale;
      const width = Math.max(4,(7+rand()*13+depth*4)*scale);
      const y = base-h;
      ctx.fillStyle = color;
      ctx.fillRect(x,y,width+1,h);
      if (tall || depth===0) {
        ctx.fillRect(x+width/4,y-rand()*9,width/2,10);
        if (rand()<0.13) ctx.fillRect(x+width/2,y-12,1,12);
      } else {
        ctx.beginPath();
        ctx.moveTo(x,y);ctx.lineTo(x+width*0.18,y-7*scale);
        ctx.lineTo(x+width*0.82,y-7*scale);ctx.lineTo(x+width,y);ctx.fill();
        ctx.fillRect(x+width*0.66,y-10*scale,2,9*scale);
      }
      if (depth>0) windows(ctx,rand,x,y,width,h,3+depth*0.8,depth*0.33);
      x+=width;
    }
  }
}

function paris(ctx,x,y,s) {
  ctx.save();
  ctx.translate(x,y);ctx.scale(s,s);
  ctx.fillStyle=ctx.strokeStyle='#181b43';
  for (let j=0;j<2;j++) {
    ctx.fill(new Path2D('M-3 -151Q-5 -77 -14 -48Q-21 -20 -42 0H-21Q-13 -27 0 -26V-34H-10Q-3 -68 0 -148Z'));
    ctx.fillRect(-5,-153,5,7); ctx.fillRect(-2,-164,2,14);
    ctx.fillRect(-15,-66,15,4);ctx.fillRect(-26,-35,26,5);
    for(let i=0;i<5;i++) {
      const dy = -61+i*5;
      ctx.stroke(new Path2D('M-12 '+dy+' l18 5'));
    }
    ctx.scale(-1,1);
  }
  ctx.fillRect(-0.6,-177,1.2,23);
  ctx.fillStyle='#ffc397';
  sparkle(ctx,0,-177,2.8);
  for (const [dy,span] of [[-64,13],[-33,23],[-151,4]]) {
    for (let dx=-span;dx<=span;dx+=3) ctx.fillRect(dx,dy,1.6,1.2);
  }
  ctx.restore();
}

function york(ctx,x,y,s) {
  const rand = random(879);
  ctx.save();
  ctx.translate(x,y);ctx.scale(s,s);
  for (const [w,h] of [[46,66],[36,103],[28,118],[20,126],[12,134],[6,150],[1.5,173]]) {
    ctx.fillStyle='#17193e';
    ctx.fillRect(-w/2,-h,w,h);
    if (w===36 || w===12) windows(ctx,rand,-w/2,-h,w,h,4,0.66);
    if (w===20 || w===28) {
      ctx.fillStyle='#fbd1ac';
      for(let i=3;i<w;i+=3)ctx.fillRect(-w/2+i,-h+2,1,6);
    }
  }
  ctx.fillStyle='#ffb58e';sparkle(ctx,0,-174,2.5);
  ctx.restore();
}

function riverside(ctx,w,base,s,cities) {
  ctx.save();
  ctx.translate(0,base);
  ctx.scale(1,s);
  const a=w*0.09, b=w*0.91;
  cities.slice(0,2).forEach((city,i)=>{
    const x=i ? b:a;
    const size=w<680?0.78:1;
    if (city.id==='2988507') paris(ctx,x,0,size);
    if (city.id==='5128581') york(ctx,x,0,size);
  });
  const rand=random(499);
  ctx.fillStyle='#151639';
  for (let side=0;side<2;side++) {
    let x=0;
    while (x<w*0.37) {
      const width=12+rand()*36, h=(1-x/(w*0.42))*(14+rand()*30);
      ctx.fillStyle='#151639';
      ctx.fillRect(x,-h,width,h);
      windows(ctx,rand,x,-h,width,h,6,0.8);
      x+=width;
    }
    ctx.translate(w,0);ctx.scale(-1,1);
  }
  // A low arched bridge and lamps between the two banks.
  const span = Math.min(80,w/8);
  const start = w/2-span*2.5;
  ctx.fillStyle = '#1b1d46';
  for(let j=0;j<5;j++) {
    const x=start+j*span;
    ctx.beginPath();
    ctx.moveTo(x,1);ctx.lineTo(x+5,1);
    ctx.bezierCurveTo(x+5,-14,x+span-5,-14,x+span-5,1);
    ctx.lineTo(x+span+1,1);ctx.lineTo(x+span+1,-14);ctx.lineTo(x,-14);
    ctx.fill();
    ctx.fillRect(x,-21,1,7);
  }
  ctx.fillStyle = '#ffd6a7';
  for(let j=0;j<6;j++)sparkle(ctx,start+j*span,-21,1.9);
  ctx.restore();
}

function water(ctx,w,h,base) {
  const rand = random(380);
  ctx.fillStyle=gradient(ctx,h,[[base/h,'#625488'],[1,'#161a43']]);
  ctx.fillRect(0,base,w,h-base);
  for(let i=0;i<w*1.9;i++) {
    const x=rand()*w, y=rand();
    const column = Math.sin(x/6)+Math.sin(x/15)+Math.sin(x/4.2);
    ctx.globalAlpha=rand()*(1-y*0.86)*0.75;
    ctx.fillStyle=column>1.05?'#fac49e':column<-0.6?'#16183b':'#9899ec';
    ctx.fillRect(x,base+y*(h-base),rand()*9+1,0.5+rand()*0.9);
  }
  ctx.globalAlpha=1;
  ctx.fillStyle='#12152e';
  for(const right of [false,true]) {
    ctx.save();
    if(right){ctx.translate(w,0);ctx.scale(-1,1)}
    ctx.beginPath();ctx.moveTo(0,base-5);ctx.lineTo(w*0.27,base-5);
    ctx.lineTo(w*0.27,base+7);ctx.lineTo(0,h-2);ctx.fill();
    for(let x=0;x<w*0.27;x+=Math.max(w/32,18)) {
      ctx.fillStyle='#171a3e';ctx.fillRect(x,base-14,1.5,10);
      ctx.fillStyle='#ffdba0';sparkle(ctx,x+0.7,base-15,1.8);
    }
    ctx.restore();
  }
}

export function drawSky(canvas,cities) {
  const w = canvas.clientWidth, h=canvas.clientHeight;
  if (!w || !h) return;
  const ratio=Math.min(2,window.devicePixelRatio || 1);
  canvas.width=w*ratio;canvas.height=h*ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio,ratio);
  const base=h-(w>=700?36:22);
  const scale = w>=880?1:w>=700?0.82:0.64;
  // The last two city rows can make the sky much taller. Keep the
  // bright horizon in the space below the readings at every height.
  const dusk=Math.max(w<760?0.845:0.795,1-(w>=700?56:74)/base);
  const sunset=fraction=>dusk+(1-dusk)*fraction;
  ctx.fillStyle=gradient(ctx,base,[[0,'#0e1439'],[0.44,'#282c72'],[0.72,'#484696'],[dusk,'#6054a0'],[sunset(.49),'#ce89b1'],[sunset(.79),'#ffb491'],[1,'#ffcf9f']]);
  ctx.fillRect(0,0,w,h);
  stars(ctx,w,base);
  clouds(ctx,w,base);
  // Dim the upper edge of the cloud bank behind the last two readings.
  // Keep the glow at the horizon and the windows in the town untouched.
  if(cities.length>2){
    ctx.fillStyle=gradient(ctx,base,[[0.55,'#201e5e00'],[0.80,'#201e5e55'],[dusk,'#201e5e70'],[sunset(.55),'#201e5e00']]);
    ctx.fillRect(0,0,w,base);
  }
  town(ctx,w,base,scale,cities);
  riverside(ctx,w,base,scale,cities);
  water(ctx,w,h,base);
}

const textures = new Map();

// Small value-noise octaves roughen the boundaries of the lunar seas.
function texture(size) {
  if (textures.has(size)) return textures.get(size);
  const rand=random(12);
  const map=new Float32Array(size*size);
  const seas=[
    [-0.38,-0.38,0.32,0.31,0.24],[-0.65,-0.11,0.21,0.42,0.16],
    [-0.29,0.03,0.18,0.14,0.21],[-0.37,0.21,0.24,0.14,0.16],
    [-0.56,0.37,0.12,0.1,0.21],[0.21,-0.33,0.2,0.18,0.27],
    [0.43,-0.09,0.22,0.17,0.25],[0.75,-0.3,0.12,0.14,0.26],
    [0.53,0.19,0.12,0.12,0.24],[0.78,0.13,0.12,0.16,0.16],
    [0.07,-0.67,0.35,0.075,0.16],[0.01,0.14,0.09,0.09,0.15]
  ];
  for(let step=Math.max(1,Math.round(size/16));step>0;step=Math.floor(step/2)) {
    const side = 2+Math.ceil(size/step);
    const noise=Float32Array.from({length:side*side},()=>rand()-0.5);
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      const i=Math.floor(y/step)*side+Math.floor(x/step);
      const fx=(x%step)/step, fy=(y%step)/step;
      map[y*size+x]+= (1-fy)*((1-fx)*noise[i]+fx*noise[i+1])
        + fy*((1-fx)*noise[i+side]+fx*noise[i+side+1]);
    }
  }
  for(let i=0;i<map.length;i++) {
    const x=(i%size+0.5)*2/size-1, y=(Math.floor(i/size)+0.5)*2/size-1;
    if(x*x+y*y>1) continue;
    const noise=map[i];
    let shade=0;
    for(const [cx,cy,rx,ry,opacity] of seas) {
      const distance=((x-cx)/rx)**2+((y-cy)/ry)**2;
      shade=Math.max(shade,opacity*Math.min(1,2-1.55*distance+noise*0.85));
    }
    const ray=Math.atan2(y-0.69,x+0.16);
    const ridge=Math.pow(Math.abs(Math.sin(ray*17)+Math.cos(ray*21))/2,9);
    map[i]=0.97+noise*0.08-shade+ridge*0.1;
  }
  for(let i=0;i<size*2;i++) {
    const x=Math.floor(rand()*size), y=Math.floor(rand()*size);
    const r=Math.max(1,rand()**6*size*0.036);
    for(let a=-Math.ceil(r);a<=r;a++) for(let b=-Math.ceil(r);b<=r;b++) {
      const d=(a*a+b*b)/r**2;
      if(d<=1) map[(y+a)*size+x+b]+=d<0.6?-0.065:0.11;
    }
  }
  textures.set(size,map);
  return map;
}

export function drawMoon(canvas,{lit,waxing},orientation) {
  const ctx=canvas.getContext('2d');
  const size=canvas.width;
  const material=texture(size);
  const image=ctx.createImageData(size,size);
  const intensity=2*Math.sqrt(lit*(1-lit));
  const angle=orientation?.light ?? (waxing?0:Math.PI);
  const nx=intensity*Math.cos(angle),ny=intensity*Math.sin(angle),nz=2*lit-1;
  const c=Math.cos(orientation?.rotation||0),s=Math.sin(orientation?.rotation||0);
  for(let i=0;i<size*size;i++) {
    const x=(i%size+0.5)*2/size-1;
    const y=(Math.floor(i/size)+0.5)*2/size-1;
    const r=x*x+y*y;
    if (r>=1) continue;
    const z=Math.sqrt(1-r);
    const light = nx*x+ny*y+nz*z;
    const day=light>0 ? (0.82+Math.pow(light,0.38)*0.18)*Math.min(1,light*size/2) : 0;
    const tx=Math.floor((1+c*x+s*y)*size/2),ty=Math.floor((1-s*x+c*y)*size/2);
    const albedo = material[tx+ty*size]*(0.77+0.23*Math.pow(z,0.4));
    const rim = (1-z)**4;
    for(let channel=0;channel<3;channel++) {
      const night=[40,46,107][channel]+32*rim;
      const white=[274,259,221][channel];
      image.data[i*4+channel]=albedo*((1-day)*night+day*white);
    }
    image.data[i*4+3]=Math.min(255,(1-r)*size*64);
  }
  ctx.putImageData(image,0,0);
}
