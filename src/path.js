import {Vector3 as V,MathUtils} from 'three';

export const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const forward=(yaw,r=1)=>new V(Math.sin(yaw)*r,0,Math.cos(yaw)*r);
const pivot=cat=>cat.position.clone().add(forward(cat.heading,cat.motion.cfg.zH));
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// The cat pivots about its hind feet. Plan from the hips rather than treating
// the root as the centre of the turn, especially on short walks across the mat.
export function destination(cat,toy,flee,viewYaw){
  const hip=pivot(cat),away=forward(viewYaw+Math.PI),start=Math.random()*Math.PI*2;
  let goal, best=-Infinity;
  for(let i=0;i<32;i++){
    const angle=start+i*Math.PI/16;
    const p=forward(angle,flee?.304:.15+Math.random()*.129);
    const delta=p.clone().sub(hip),dist=delta.length()+cat.motion.cfg.zH;
    const heading=Math.atan2(delta.x,delta.z);
    const turn=Math.abs(angleDelta(heading,cat.heading));
    // Leave space for the paws. Avoid the ball and avoid doubling back on
    // every step. A dash needs a longer clear path away from the viewer.
    const along=MathUtils.clamp(toy.clone().sub(hip).dot(delta)/delta.lengthSq(),0,1);
    const clearance=gap(hip.clone().addScaledVector(delta,along),toy);
    const score=(flee?dist*2.8+.5*delta.normalize().dot(away)-.09*turn:
      .6*Math.random()-.13*turn-Math.abs(dist-.252))
      -Math.max(0,(flee?.215:.135)-dist)*15-Math.max(0,.112-clearance)*14
      -Math.max(0,.15-gap(p,toy))*10;
    if(score>best){best=score;goal=p;}
  }
  return goal;
}

export function mealHeading(cat,toy,viewYaw){
  const hip=pivot(cat),s=cat.params.size;
  let best=Infinity,yaw=cat.heading;
  for(let i=0;i<32;i++){
    const a=cat.heading+i*Math.PI/16;
    const p=hip.clone().add(forward(a,.16*s-cat.motion.cfg.zH));
    const angle=Math.abs(angleDelta(a,viewYaw));
    const cost=Math.abs(angleDelta(a,cat.heading))+.55*Math.abs(angle-.89)
      +80*Math.max(0,p.length()-.406)+75*Math.max(0,.129-gap(p,toy));
    if(cost<best){best=cost;yaw=a;}
  }
  return yaw;
}

// Steer at simulation frequency. Slow down before stopping so a fast run
// still ends on the carpet, even at the lowest display frame rate.
export function advance(cat,goal,kind,now){
  const {pos,start}=goal, dx=pos.x-cat.position.x,dz=pos.z-cat.position.z;
  const d=Math.hypot(dx,dz), dash=kind==='flee';
  const zH=cat.motion.cfg.zH;
  const heading=Math.atan2(dx-zH*Math.sin(cat.heading),dz-zH*Math.cos(cat.heading));
  const turn=Math.abs(angleDelta(heading,cat.heading));
  if(d<(dash?.022:.036)||now-start>6||(goal.running&&d<.085&&d>goal.last))return true;
  goal.last=d;
  const ready=turn<(dash?.104:.23)||goal.running&&turn<.47;
  if(ready)goal.running=true;
  const top=dash?cat.gears.trot*.93:cat.gears.walk*(kind==='wander'?.48:.65);
  const speed=ready?Math.min(top,Math.sqrt(14*Math.max(.001,d-.015))):0;
  cat.move({heading,speed});
  return false;
}
