import * as T from 'three';
import {createAnimal,clearBuildCache,setWorkerFactory} from 'procedural-animals';
import kitten from './kitten.js';
import {quality} from './quality.js';
import {options,modelKey} from './options.js';
import {lens} from './lens.js';
import {room} from './room.js';
import {advance,angleDelta,destination,mealHeading} from './path.js';
import {profile,$,$$,hearts,toast,coats,coatName} from './profile.js';
import {purr,soundToggle} from './audio.js';

const V=T.Vector3, {clamp,damp}=T.MathUtils;
const canvas=$('#world'), scene=new T.Scene(), camera=new T.PerspectiveCamera(31,1,.019,8);
const settings={variant:'ginger',age:'juvenile',hair:'short'};
const saveKey='tangyuan-cat-v1';
try {
  const stored=JSON.parse(localStorage.getItem(saveKey));
  if(stored && Object.hasOwn(coats,stored.variant) && ['adult','juvenile'].includes(stored.age))
    Object.assign(settings,{variant:stored.variant,age:stored.age,hair:stored.hair==='long'?'long':'short'});
} catch {} // local storage can be blocked on file://

let requested={...settings};
const pet=profile(settings,change=>{
  requested={...requested,...change};
  if(!building&&!matches(settings,requested))generate(requested);
});
function matches(a,b){return a.variant===b.variant&&a.age===b.age&&a.hair===b.hair;}
const controls=$$('[data-act]');
const labels={stand:'在看你',sit:'乖乖坐好',knead:'正在踩奶',groom:'正在洗脸',sleep:'打盹中',loaf:'趴着休息',pet:'好舒服',walk:'散步中',ball:'玩毛线球',
  wander:'闲逛中',eat:'准备开饭',startle:'吓了一跳',flee:'快跑呀'};
const status=$('#status');
let cat,world,view,clock=0,previous=0,building=false,builds=0,actionId=0,active='stand',goal=null;
const home={yaw:0,tilt:.295,zoom:1};
const orbit={...home},desired={...home};
const focus=new V(0,.105,0),aim=new V(),gaze=new V(),target=new V(),pointer=new T.Vector2();
let pauseUntil=0,meal=null,wide=0;
let touchUntil=0,workerURL,frameMs=25,slowFrames=0,economy=false;
const ray=new T.Raycaster(),plane=new T.Plane(new V(0,1,0),0);

function select(name) {
  active=name;
  status.textContent=labels[name];
  for(const b of controls)b.setAttribute('aria-pressed',String(b.dataset.act===name));
}

function progress(value){$('#track span').style.width=value+'%';}
function fail(message,error){
  console.error(error);document.body.classList.remove('ready');
  $('#message').textContent=message;$('#track').hidden=true;$('#retry').hidden=false;
}
$('#retry').onclick=()=>location.reload();

// Classic local scripts work in file:// where fetch() of sibling files may be
// disallowed. Only try known profiles, and always retain the procedural path.
async function localModel(opts){
  if(location.protocol!=='file:'||!globalThis.DecompressionStream)return;
  if(!coats[opts.variant][3]&&opts.variant!=='ginger'&&(opts.variant!=='calico'||opts.overrides.longhair))return;
  const script=document.createElement('script');
  script.src=`cache/${modelKey(opts)}.js`;
  try{
    await new Promise(resolve=>{script.onload=script.onerror=resolve;document.head.append(script);});
    if(script.model?.version!==PET_CACHE_VERSION)return;
    const text=script.model.content;
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(text):Uint8Array.from(atob(text),c=>c.charCodeAt(0));
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).arrayBuffer();
  }catch{return;}
  finally{script.remove();}
}

async function generate(next) {
  if(building)return;
  building=true;
  if(cat)toast(`正在生成${coatName(next.variant)}…`,0);
  const opts={...options(next),
    heading:-.86,position:new V(),onProgress:part=>{
      if(part==='finish')progress(61);
      else if(part.startsWith('mesh'))progress(26);
      else progress(78);
    }};
  try {
    // Cap CPU mesh cache usage as the user tries different coat/age combinations.
    if(++builds%4===0)clearBuildCache();
    let newcomer;
    const baked=await localModel(opts);
    if(baked){
      try{newcomer=await createAnimal(kitten,{...opts,baked});}
      catch(err){console.warn('Regenerating cat from source.',err);}
    }
    if(!newcomer){
      try {newcomer=await createAnimal(kitten,opts);}
      catch(err) {
        console.warn('Worker unavailable, generating locally.',err);
        newcomer=await createAnimal(kitten,{...opts,worker:false});
      }
    }
    // Keep the previous cat interactive while rebuilding. Use the most recent
    // selection if another coat or age was chosen during the worker job.
    if(cat&&!matches(next,requested)){newcomer.dispose();toast('');return;}
    progress(94);
    ++actionId;goal=null;meal=null;wide=0;world.bowl.clear(true);
    if(cat){scene.remove(cat.object);cat.dispose();}
    cat=newcomer;scene.add(cat.object);
    cat.render.eyeRig.override.dilation=.76;
    cat.setQuality(quality(cat,view.cpu||view.small||economy));
    Object.assign(settings,next);
    try{localStorage.setItem(saveKey,JSON.stringify(settings));}catch{}
    pet.refresh();select('stand');
    Object.assign(desired,home);Object.assign(orbit,home);
    pointer.set(0,0);touchUntil=0;
    updateCamera(.02,true);
    cat.lookAt(camera.position);
    for(let i=0;i<27;i++)cat.update(1/45);
    toast('');
    if(!document.body.classList.contains('ready')) {
      $('#message').textContent=`${pet.name}快来啦`;
      await view.warm(scene);
      previous=performance.now();
      draw(previous);progress(100);
      requestAnimationFrame(()=>document.body.classList.add('ready'));
    }
  } catch(error) {
    if(!document.body.classList.contains('ready'))fail('小猫生成失败，请用新版 Chrome 或 Edge 打开。',error);
    else {console.error(error);toast('换装失败，请再试一次');}
    if(matches(next,requested))requested={...settings};
  } finally {
    building=false;
    if(cat&&!matches(requested,settings))generate(requested);
  }
}

// Cancel both library actions and the room's multi-stage behaviours. A touch
// keeps the seated/loafing pose. Every async continuation checks its ticket.
function interrupt(keepPose=false){
  goal=null;meal=null;pauseUntil=0;touchUntil=0;world.bowl.clear();
  cat.move({heading:cat.heading}).lookAt(null);
  if(keepPose){
    for(const a of ['groom','knead','slowblink','eat','hit'])cat.stopAction(a);
  }else cat.stopAction();
  return ++actionId;
}
async function act(name){
  if(!cat)return;
  const was=active;
  const ticket=interrupt(name==='pet');
  if(name==='pet') {
    select('pet');purr();
    hearts(cat.motion.headPose.position.clone().add(new V(0,.058*cat.params.size,0)).project(camera));
    if(was==='sleep')await cat.play('sit');
    if(ticket!==actionId)return;
    await cat.play('slowblink');
    if(ticket===actionId)select(['sit','loaf'].includes(cat.state.posture)?cat.state.posture:'stand');
    return;
  }
  if(was===name)name='stand';
  select(name);
  if(['sit','loaf','sleep','stand'].includes(name))return cat.play(name,{side:1});
  pauseUntil=Infinity;
  await cat.play('stand');
  if(ticket!==actionId)return;
  if(name==='wander'||name==='flee')return nextTrip();
  if(name==='eat'){
    const heading=mealHeading(cat,world.yarn.center,orbit.yaw);
    meal={heading,start:clock,ticket};cat.move({heading});return;
  }
  if(name==='knead')purr();
  // Use the cat's built-in bristle response with no displacement or impact.
  if(name==='startle')await cat.play('hit',{strength:0});
  else await cat.play(name,{side:1});
  if(ticket===actionId)select('stand');
}

function feed(){
  if(!meal)return;
  if(meal.served===undefined){
    const settled=Math.abs(angleDelta(meal.heading,cat.heading))<.055&&cat.speed<.02&&Math.abs(cat.motion.yawRate)<.12;
    if(clock-meal.start<.35||(!settled&&clock-meal.start<3.8))return;
    meal.served=clock;
    cat.move({heading:cat.heading});world.bowl.serve(cat);
  }else if(clock-meal.served>.48){
    const {ticket}=meal;meal=null;
    status.textContent='正在进食';world.bowl.eat(clock);
    cat.play('eat',{duration:5.55}).then(()=>{
      if(ticket!==actionId)return;
      world.bowl.clear();select('stand');
    });
  }
}

function nextTrip(){
  const pos=destination(cat,world.yarn.center,active==='flee',orbit.yaw);
  cat.lookAt(null);status.textContent=labels[active];goal={pos,start:clock};
}
function walk(point,ball=false){
  interrupt();
  const toy=world.yarn.center;
  const pos=point.clone();pos.y=0;pos.clampLength(0,.307);
  // Stop a nose length away from the wool, including on a normal ground click.
  const near=new V(pos.x-toy.x,0,pos.z-toy.z);
  if(ball||near.length()<.109){
    near.set(cat.position.x-toy.x,0,cat.position.z-toy.z);
    if(near.length()<.04)near.set(1,0,0);
    pos.copy(toy).addScaledVector(near.normalize(),.17*cat.params.size);pos.y=0;
    pos.clampLength(0,.31);ball=true;
  }
  goal={pos,start:clock};
  select(ball?'ball':'walk');world.point(pos);
  if(ball)world.yarn.play();
}
function finishWalk(){
  goal=null;
  if(active==='wander'||active==='flee'){
    const dash=active==='flee';
    cat.move({heading:cat.heading});
    pauseUntil=clock+(dash?.55:1.05+Math.random()*1.85);
    status.textContent=dash?'躲好了':'四处看看';
  }else if(active==='ball'){
    const d=world.yarn.center.clone().sub(cat.position);
    cat.move({speed:0,heading:Math.atan2(d.x,d.z)});
    world.yarn.play();touchUntil=clock+2.7;select('ball');
  }else{
    cat.move({speed:0,heading:orbit.yaw-.61});select('stand');
  }
}
function steer(dt){
  const eyes=cat.render.eyeRig.override;
  const dilation=active==='startle'||active==='flee'?1:cat.params.style?.62:.76;
  eyes.dilation=damp(eyes.dilation,dilation,8,dt);
  if(goal) {
    if(advance(cat,goal,active,clock))finishWalk();
    return;
  }
  if(active==='eat'){feed();return;}
  if(active==='wander'){
    if(clock>=pauseUntil)nextTrip();
    else if(Number.isFinite(pauseUntil)){
      const a=cat.heading+.73*Math.sin(clock*2.65);
      cat.lookAt(gaze.set(Math.sin(a)*.53,.145+.094*Math.cos(clock*3),Math.cos(a)*.53).add(cat.position));
    }
    return;
  }
  if(active==='flee'){
    if(clock>=pauseUntil){cat.move({heading:orbit.yaw-.71});select('stand');}
    return;
  }
  if(active==='ball') {
    if(touchUntil>clock){cat.lookAt(world.yarn.center);return;}
    select('stand');
  }
  if(['groom','sleep','knead','startle'].includes(active)) {cat.lookAt(null);return;}
  // Keep the neck within a comfortable arc. Orbiting behind the cat lets you see its back.
  const diff=angleDelta(orbit.yaw,cat.heading);
  if(Math.abs(diff)>1.42) {cat.lookAt(null);return;}
  const follow=clamp((touchUntil-clock)*2,0,1);
  const yaw=cat.heading+clamp(diff+pointer.x*.43*follow,-1.13,1.13);
  const s=cat.params.size;
  const lift=active==='pet'?.067:0;
  gaze.copy(cat.position).add(target.set(Math.sin(yaw)*.88,
    s*(.234+lift)+(Math.min(orbit.tilt,.54)-.12)*.58+pointer.y*.29*follow,.88*Math.cos(yaw)));
  cat.lookAt(gaze);
}

function updateCamera(dt,snap=false){
  for(const k of ['yaw','tilt','zoom'])orbit[k]=snap?desired[k]:damp(orbit[k],desired[k],13,dt);
  const s=cat.params.size;
  const lying=['loaf','sleep'].includes(active);
  const h=lying?.065:active==='eat'?.093:active==='startle'?.157:.122;
  const recenter=orbit.zoom>1.11?clamp((orbit.zoom-1.11)*.56,0,.54):0;
  aim.set(cat.position.x*.86,s*h,cat.position.z*.86);
  if(recenter)aim.lerp(cat.motion.headPose.position,recenter);
  if(snap)focus.copy(aim);else focus.lerp(aim,1-Math.exp(-dt*(active==='flee'?11:6)));
  wide=damp(wide,active==='flee'?.27:active==='wander'?.15:active==='startle'?.12:0,5,dt);
  const span=.535*s*(1+wide+(cat.params.longhair?.055:0))*Math.max(1,Math.min(2.4,.89/camera.aspect));
  const distance=.79;
  camera.fov=2*Math.atan(span/(distance*2*orbit.zoom))*180/Math.PI;
  camera.updateProjectionMatrix();
  const r=Math.cos(orbit.tilt)*distance;
  camera.position.set(r*Math.sin(orbit.yaw),Math.sin(orbit.tilt)*distance,r*Math.cos(orbit.yaw)).add(focus);
  camera.lookAt(focus);camera.updateMatrixWorld();
  return distance;
}

const sphere=new T.Sphere(new V(),.1);
function hit(p,r){sphere.center.copy(p);sphere.radius=r;return ray.ray.intersectsSphere(sphere);}
function tap(e){
  if(!cat)return;
  ray.setFromCamera(new T.Vector2(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight),camera);
  const ball=world.yarn;
  if(hit(ball.center,ball.r*1.21))return walk(ball.center,true);
  const s=cat.params.size;
  const bones=cat.render.skeleton.byName;
  // The library skins on the GPU. Hit-test live bones, not bind-pose triangles.
  if(hit(cat.motion.headPose.position,.093*s))return act('pet');
  for(const [name,b] of Object.entries(bones)){
    const radius=/^(chest|spine|pelvis|neck)/.test(name)?.081:name.startsWith('tail')?.025:.039;
    if(hit(target.setFromMatrixPosition(b.matrixWorld),radius*s))return act('pet');
  }
  const p=ray.ray.intersectPlane(plane,new V());
  if(p&&p.length()<1.44)walk(p);
}

const fingers=new Map();let moved=false;
const gap=()=>{const [a,b]=fingers.values();return Math.hypot(b.x-a.x,b.y-a.y);};
function zoom(f){desired.zoom=clamp(desired.zoom*f,.66,2.24);}
canvas.onpointerdown=e=>{
  if(e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,total:0});
  moved=fingers.size>1;canvas.classList.add('drag');
};
canvas.onpointermove=e=>{
  const p=fingers.get(e.pointerId);
  if(!p){
    if(active!=='ball'&&e.pointerType==='mouse'){
      pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);touchUntil=clock+2.3;
    }return;
  }
  const before=fingers.size===2?gap():0;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;
  p.x=e.clientX;p.y=e.clientY;p.total+=Math.hypot(dx,dy);
  if(before>0){zoom(gap()/before);return;}
  if(p.total>5&&fingers.size===1){
    moved=true;desired.yaw-=dx*.007;desired.tilt=clamp(desired.tilt+dy*.005,.055,1.28);
  }
};
canvas.onpointerup=e=>{
  if(!fingers.delete(e.pointerId))return;
  if(!fingers.size)canvas.classList.remove('drag');
  if(!moved)tap(e);
};
canvas.onpointercancel=e=>{moved=true;fingers.delete(e.pointerId);canvas.classList.remove('drag');};
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*(e.deltaMode===1?.04:.00125)));},{passive:false});
if(matchMedia('(pointer: coarse)').matches)$('#zoomHint').textContent='双指缩放';
controls.forEach(b=>b.onclick=()=>act(b.dataset.act));
$('#reset').onclick=()=>{
  if(!cat)return;
  const yaw=cat.heading+.86;
  Object.assign(desired,home,{yaw:orbit.yaw+angleDelta(yaw,orbit.yaw)});
  pointer.set(0,0);touchUntil=0;
};
$('#sound').onclick=()=>{
  const on=soundToggle(),el=$('#sound');el.setAttribute('aria-pressed',on);
  el.dataset.tip=on?'关闭声音':'开启声音';el.setAttribute('aria-label',el.dataset.tip);
  toast(on?'呼噜声已开启':'已静音',1100);
};
$('#photo').onclick=()=>{
  if(!cat)return;
  // Capture the WebGL drawing buffer synchronously, within the click gesture.
  const a=document.createElement('a');
  try{
    view.render(scene,camera.position.distanceTo(focus));
    a.href=canvas.toDataURL('image/png');
    if(a.href==='data:,')throw new Error('Empty canvas');
    const safeName=pet.name.replace(/[<>:"/\\|?*]/gu,'_');
    a.download=`${safeName}-${coatName(settings.variant)}-${Date.now()}.png`;
    document.body.append(a);a.click();
  }catch(error){console.warn(error);toast('照片生成失败，请再试一次');return;}
  finally{a.remove();}
  const flash=$('#light');flash.classList.add('flash');flash.onanimationend=()=>flash.classList.remove('flash');
};

function draw(now) {
  const elapsed=clamp((now-previous)*.001,0,.1);previous=now;
  if(!economy && !view.small && !view.cpu && clock>1 && !building){
    frameMs=frameMs*.95+elapsed*50;
    slowFrames=frameMs>35?slowFrames+1:0;
    if(slowFrames>12){economy=true;cat.render.setQuality(quality(cat,true),{transition:.45});}
  }
  const n=Math.max(1,Math.ceil(elapsed/.035));
  for(let i=0;i<n;i++){
    clock+=elapsed/n;steer(elapsed/n);cat.update(elapsed/n);
  }
  world.update(cat,clock,elapsed);
  view.render(scene,updateCamera(elapsed));
  requestAnimationFrame(draw);
}
async function start(){
  try {
    view=lens(canvas,camera);
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('显卡连接已中断，请重新加载。',e);});
    workerURL=URL.createObjectURL(new Blob([PET_WORKER],{type:'text/javascript'}));
    setWorkerFactory(()=>new Worker(workerURL));
    // The room must exist before a cache hit can install a cat.
    world=room(scene);
    const constructing=generate({...settings});
    await constructing;
  }catch(e){fail('请在支持 WebGL 2 的浏览器中打开，并启用硬件加速。',e);}
}
requestAnimationFrame(()=>requestAnimationFrame(start));
