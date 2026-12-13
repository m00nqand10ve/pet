// This hook runs in the library's reference space before proportion warps and skinning.
// It is installed both in the meshing workers and in the synchronous fallback.
import cat from 'procedural-animals/species/cat';
import {SDFModel} from '../node_modules/procedural-animals/src/core/sdf/sdf.js';

const originalCoat = cat.coat;
const variation = cat.variation, eyes = cat.eyeSpecs,render = cat.render;
// The stock feeding pose reaches the ground. Raise its mouth target to the
// surface of the food, smoothly following the action's blend in and out.
const behaviour=cat.motion.hooks.update;
cat.motion.hooks.update=(pose,dt,layer)=>{
  behaviour(pose,dt,layer);
  const bite=layer.oneshots.find(a=>a.name==='eat');
  if(bite)pose.headPos.y+=.012*layer.engine.cfg.s*bite.w;
};
const smooth = (a,b,v) => {
  const k = Math.max(0,Math.min(1,(v-a)/(b-a)));
  return k*k*(3-2*k);
};
const mix=(a,b,t)=>a+(b-a)*t;

// Breed-inspired profiles share the domestic cat rig. The library applies these
// warps to the mesh, eyes and joint centres together, before solving the gait.
const styles={siamese:'black',siameseBlue:'black',british:'grey',silver:'grey'};
cat.variation=(rng,opts)=>{
  const style=opts.variant, base=styles[style];
  if(!base)return variation(rng,opts);
  const p=variation(rng,{...opts,variant:base});
  const rag=base==='tuxedo', siam=base==='black', brit=base==='grey';
  Object.assign(p,{style,longhair:rag,eye:brit?(style==='silver'?'green':'copper'):'blue',
    pinkNose:rag,white:0,blaze:0,tailTip:false,locket:false,ghost:.06,coatWarmth:-.4,
    jowl:(brit?1.18:rag?1.065:.91)*(p.juv?.94:1),limb:brit?1.12:siam?.94:1.03,
    cob:brit?.98:0,tail:(p.juv?.8:1)*(brit?.92:1.07)});
  for(const warp of p.warps){
    if(warp.type==='girth')warp.k=(brit?1.18:rag?1.05:.91)-p.juv*.03;
    if(warp.type==='length')warp.k=(brit?.94:1.035)-p.juv*.06;
    if(warp.type==='legs')warp.k=(brit?.97:siam?1.05:1)-p.juv*.1;
    if(warp.type==='scaleAbout'&&warp.c[1]>.25)warp.k=(brit?.72:rag?.95:1.16)*(p.juv?1.08:1);
    else if(warp.type==='scaleAbout'&&warp.c[1]>.2)warp.k=(brit?1.14:rag?1.05:.965)*(p.juv?1.24:1);
  }
  return p;
};

cat.eyeSpecs=(p,rig)=>{
  const specs=eyes(p,rig);
  for(const {look} of specs){
    if(p.style==='silver')look.lidColor=[.28,.295,.31];
    if(!p.style||p.eye!=='blue')continue;
    look.lidColor=p.style.endsWith('Blue')?[.13,.14,.17]:[.085,.052,.042];
    look.iris={inner:[.08,.25,.56],mid:[.115,.46,.92],hi:[.46,.83,1],outer:[.022,.088,.24]};
  }
  return specs;
};

cat.render=p=>{
  const hints=render(p);
  return hints;
};

// Point colour is evaluated in the unposed reference space. Keep the original
// shading channels for the ear cups, mouth, eyes, nose and paw pads.
function breedCoat(ctx,coat){
  const {pos,nV,params:{style}}=ctx;
  const {tint,patternColor,region,tailT,ventral,headW,furLen}=coat;
  const blue=style.endsWith('Blue');
  const point=blue?[.126,.139,.18]:[.051,.027,.021];
  const mantle=blue?[.50,.514,.555]:[.61,.445,.312];
  const cream=[.935,.822,.671];
  for(let i=0;i<nV;i++){
    const j=i*4, r=region[i];
    if(tint[j+3]>.05){
      if(style==='silver'&&pos[3*i+2]>.213&&tint[j+3]===1)tint.set([.62,.245,.22],j);
      continue;
    }
    const x=Math.abs(pos[3*i]),y=pos[3*i+1],z=pos[3*i+2];
    const noise=.5*Math.sin(310*x+120*z)*Math.cos(187*y)+.5*Math.sin(190*z-101*y+48*x);
    const d=y-.238, t=tailT[i], face=headW[i];
    if(r===5){
      const inner=smooth(.02,.19,tint[j]);
      for(let k=0;k<3;k++)tint[j+k]=mix(style==='silver'?.31:point[k]*.77,[.51,.25,.24][k],inner);
      continue;
    }
    if(style==='silver'){
      // Soft silver tipping along the back, a pale throat and a dark tail tip.
      const tip=Math.max((1-ventral[i])*smooth(.11,.256,y)*.75,smooth(.2,.97,t));
      const shade=mix(.8,.164,tip)+.026*noise;
      for(let k=0;k<3;k++)tint[j+k]=shade*[.955,.98,1][k];
      patternColor[j+3]*=.24;
      continue;
    }
    const top=smooth(.115,.225,y+.002*noise)*(1-ventral[i]);
    const cape=top*smooth(.125,-.025,z)*.84;
    const mask=smooth(1.28,.71,Math.hypot(x/.046,(d+.005)/.041,(z-.209)/.082)+.026*noise);
    const legs=smooth(.117,.025,y+.003*noise);
    const pigment=Math.max(mask*face,legs,smooth(-.164,-.222,z),smooth(0,.19,t));
    const veil=0;
    const darkness=mix(1,.74,smooth(.02,.072,d)+t*.66);
    for(let k=0;k<3;k++){
      const ground=mix(cream[k],mantle[k],cape);
      const colour=mix(mix(ground,point[k]*darkness,pigment),cream[k],veil);
      tint[j+k]=patternColor[j+k]=colour*(1+.032*noise);
    }
    furLen[i]*=.84;
  }
  return coat;
}

cat.coat = function milkSocks(ctx) {
  const coat = originalCoat(ctx);
  if(ctx.params.style&&ctx.params.style!=='british')return breedCoat(ctx,coat);
  if (ctx.params.variant !== 'ginger') return coat;
  const { pos, nV } = ctx, {tint,patternColor} = coat;
  const milk = [0.98,0.925,0.84];
  for (let i=0;i<nV;i++) {
    const p=3*i, j=4*i;
    if (tint[j+3] > 0.05) continue; // keep the pink nose, ears and toe beans
    const x=Math.abs(pos[p]), y=pos[p+1], z=pos[p+2];
    const edge=0.0014*Math.sin(z*346+x*101)+0.001*Math.cos(y*332-x*171);
    const sock=smooth(0.048,0.032,y+edge+(z<0?0.006:0));
    const bib=smooth(0.045,0.022,x+edge)*smooth(0.076,0.099,z)*smooth(0.218,0.19,y+edge);
    const chin=smooth(0.038,0.027,Math.hypot(x,(y-0.208)*1.65)+edge)*smooth(0.168,0.194,z);
    const blaze=smooth(0.01,0.004,x+edge+0.32*(y-0.24))*smooth(0.26,0.237,y)*smooth(0.2,0.217,z);
    const white=Math.max(sock,bib,chin,blaze);
    for (let k=0;k<3;k++) {
      tint[j+k] += (milk[k]-tint[j+k])*white;
      patternColor[j+k] += (milk[k]-patternColor[j+k])*white;
    }
  }
  return coat;
};
export default cat;
