import * as T from 'three';

// Seeded so the wood, wool, daylight, and the view outside stay put when reloading.
function rng(seed) {
  return () => ((seed = (Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
export const rand = rng(4537);
const TAU = Math.PI*2;

export function paint(w,h,draw) {
  const cv=document.createElement('canvas');
  cv.width=w; cv.height=h;
  const cx=cv.getContext('2d');
  draw(cx,w,h);
  const map=new T.CanvasTexture(cv);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=8;
  return map;
}

function flecks(ctx,w,h,amplitude) {
  const img=ctx.getImageData(0,0,w,h), a=img.data;
  for (let i=0;i<a.length;i+=4) {
    const n=(rand()-.5)*amplitude;
    a[i]+=n; a[i+1]+=n; a[i+2]+=n;
  }
  ctx.putImageData(img,0,0);
}

function circle(ctx,x,y,r,fill) {
  ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
}

export function woodTexture() {
  const t=paint(1536,1536,(ctx,w,h)=>{
    ctx.fillStyle='#98623f';ctx.fillRect(0,0,w,h);
    const d=h/12;
    for(let i=0;i<12;i++) {
      const start=i*d;
      const end=rand()*w;
      for(const [x,len] of [[0,end],[end,w-end]]) {
        ctx.fillStyle=['#d6a575','#dfb284','#dca977','#d8a576','#ebbb87'][Math.floor(rand()*5)];
        ctx.fillRect(x,start,len-1,d-2);
        ctx.fillStyle='#fff1cd66';ctx.fillRect(x,start,len-1,1.8);
      }
      ctx.save();ctx.beginPath();ctx.rect(0,start,w,d-2);ctx.clip();
      const ox=rand()*w,oy=rand()*d;
      for(let j=0;j<320;j++) {
        const v=rand()*d,a=rand()*TAU;
        ctx.beginPath();
        for(let x=0;x<=w;x+=10) {
          const u=x-ox;
          const off=Math.exp(-(u*u/64000+(v-oy)**2/1150));
          ctx.lineTo(x,start+v+2*Math.sin(x*.011+v*.02)+.8*Math.sin(x*.025+a)+off*(v-oy)*1.2);
        }
        ctx.lineWidth=.6+rand()**3*4;
        ctx.strokeStyle=rand()>.55?'rgba(112,55,22,.045)':'rgba(255,235,196,.1)';ctx.stroke();
      }
      ctx.restore();
    }
    flecks(ctx,w,h,8);
  });
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.repeat.set(3.8,3.8);t.center.set(.5,.5);t.rotation=.14;
  return t;
}

export function rugTexture() {
  return paint(2048,2048,(ctx,w,h)=>{
    ctx.fillStyle='#97b7a3';ctx.fillRect(0,0,w,h);
    ctx.save();ctx.translate(w/2,h/2);
    function ring(r,width,color,dash=[]) {
      ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=width;
      ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke();
    }
    ring(945,126,'#7ca18d');ring(1013,31,'#e9d4af');ring(977,10,'#f8e4bd');
    ring(876,8,'#fff2cd');ring(856,4,'#fff5d4',[16,10]);ring(996,3,'#537963');
    for(let i=0;i<46;i++) {
      ctx.rotate(TAU/46);
      ctx.save();ctx.translate(925,0);
      for(let j=0;j<5;j++) {
        ctx.rotate(TAU/5);
        ctx.fillStyle='#ffefcf';ctx.beginPath();ctx.ellipse(19,0,14,9,0,0,TAU);ctx.fill();
      }
      circle(ctx,0,0,8,'#f8b568');
      ctx.restore();
      circle(ctx,923,63,5,'#ffe5b9');
    }
    for(let i=0;i<1024;i+=5.1) {
      ring(i,1,'#30382d19');ring(i+1.4,1.6,'#fffbe51e');
    }
    ctx.restore();
    ctx.lineWidth=1.25;
    for(let i=0;i<150000;i++) {
      const x=rand()*w,y=rand()*h,a=rand()*TAU;
      ctx.strokeStyle=i%2?'#fffae528':'#2d412d18';ctx.beginPath();ctx.moveTo(x,y);
      ctx.lineTo(x+Math.cos(a)*6,y+Math.sin(a)*6);ctx.stroke();
    }
    flecks(ctx,w,h,28);
  });
}

// Window projections are authored as a blurred world-space mask shared by rug and planks.
export function windowMask() {
  return paint(1024,1024,(out,w,h)=>{
    const mask = document.createElement('canvas');
    mask.width=w; mask.height=h;
    const c = mask.getContext('2d');
    c.fillStyle='#86888f';c.fillRect(0,0,w,h);
    c.save();c.translate(512,512);c.transform(1,-.25,.78,1,0,0);
    c.fillStyle='#fdfcf5';
    for(let i=-2;i<=0;i++)for(let j=-1;j<=1;j++) c.fillRect(-130+i*258,-117+j*303,233,277);
    c.restore();
    for(let i=0;i<48;i++) {
      const x=rand()*1024,y=rand()*1024;
      if (Math.hypot(x-490,y-510)<155) continue;
      c.fillStyle='rgba(65,66,86,.21)';
      for(let j=0;j<13;j++) {
        c.beginPath();c.ellipse(x+rand()*145-70,y+rand()*120-60,rand()*19+10,rand()*9+5,rand()*TAU,0,TAU);c.fill();
      }
    }
    out.fillStyle='#86888f';out.fillRect(0,0,w,h);
    out.filter='blur(8px)';out.drawImage(mask,0,0);
  });
}

export function treeTexture() {
  return paint(1024,512,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#b7dfeb');sky.addColorStop(.68,'#fffbd8');sky.addColorStop(1,'#bad58e');
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    const greens=['#76985e','#afc875','#cbd674','#9ab75e','#c8de93','#8cb983'];
    for(let i=0;i<190;i++) {
      const x=rand()*w,y=h-rand()**1.25*430;
      const r=20+rand()*75;
      const leaf=greens[Math.floor(rand()*greens.length)];
      c.globalAlpha=.46;
      for(let k=0;k<38;k++) circle(c,x+(rand()-.5)*2*r,y+(rand()-.5)*r,r*rand()*.25,leaf);
    }
    for(let i=0;i<1000;i++) {
      c.globalAlpha=rand()*.65;circle(c,rand()*w,rand()*h,rand()**2*11+1,'#fffde4');
    }
  });
}

export function radial() {
  return paint(128,128,(c,w,h)=>{
    const grad=c.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,'#ffffff');grad.addColorStop(.26,'#ffffffbd');grad.addColorStop(.64,'#ffffff32');grad.addColorStop(1,'#ffffff00');
    c.fillStyle=grad;c.fillRect(0,0,w,h);
  });
}
