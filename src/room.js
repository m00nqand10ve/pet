import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, woodTexture, rugTexture, radial, rand, windowMask, treeTexture } from './textures.js';

const V=T.Vector3, PI=Math.PI, TAU=2*PI;
const matte=(color,options={})=>new T.MeshStandardMaterial({color,roughness:.84,...options});
function add(parent,geo,mat,x=0,y=0,z=0) {
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
}
function box(parent,m,x,y,z,w,h,d,r=0) {
  return add(parent,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z);
}
function cylinder(parent,m,x,y,z,r1,r2,h) {
  return add(parent,new T.CylinderGeometry(r1,r2,h,56),m,x,y,z);
}
function cord(pts,r,segments=60) {
  return new T.TubeGeometry(new T.CatmullRomCurve3(pts),segments,r,7,false);
}
const horizontal=new T.PlaneGeometry(1,1).rotateX(-PI/2);

export function room(scene) {
  scene.background=new T.Color(0xffefd6);
  const key=new T.DirectionalLight(0xffecd0,2.02);
  key.position.set(-1.45,1.72,.73);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-.84,right:.84,top:.84,bottom:-.84,near:.55,far:4.8});
  key.shadow.mapSize.set(1536,1536);key.shadow.radius=4;key.shadow.bias=-.00021;key.shadow.normalBias=.0017;
  const rim=new T.DirectionalLight(0xfff2d0,1.64);rim.position.set(-.62,.64,-1.5);
  const fill=new T.DirectionalLight(0xe9f1ff,.88);fill.position.set(1.8,.62,1.12);
  scene.add(key,rim,fill,new T.HemisphereLight(0xedf6ff,0xffe2d1,1.23));
  const gradient=radial();
  function shadow(parent,x,y,z,w,d,opacity) {
    const m=new T.MeshBasicMaterial({color:0x331800,map:gradient,transparent:true,depthWrite:false,opacity});
    const s=add(parent,horizontal,m,x,y,z);s.scale.set(w,1,d);s.renderOrder=1;return s;
  }
  const projected=windowMask();
  const groundMaterial=(map,roughness)=>{
    const m=matte('#fff',{map,roughness});
    if(map===boards)m.color.setRGB(1.07,1.22,1.4);
    m.onBeforeCompile = sh => {
      sh.uniforms.windowLight={value:projected};
      sh.vertexShader='varying vec2 groundXZ;\n'+sh.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
        groundXZ = (modelMatrix * vec4(transformed,1.)).xz;`);
      sh.fragmentShader='varying vec2 groundXZ;uniform sampler2D windowLight;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec3 lightMapRGB = texture2D(windowLight, 0.5 + groundXZ*vec2(0.54,-0.54)).rgb;
        diffuseColor.rgb *= mix(vec3(.46,.47,.53),vec3(1.11,1.06,.99),lightMapRGB);
        diffuseColor.rgb *= 1.0-.32*smoothstep(.46,1.05,length(groundXZ));`);
    };return m;
  };
  const boards=woodTexture();
  const floor=add(scene,horizontal,groundMaterial(boards,.73),0,-.011,0);
  floor.scale.set(6,1,6);floor.receiveShadow=true;
  const radius=.497;
  const rug=add(scene,new T.CircleGeometry(radius,160).rotateX(-PI/2),groundMaterial(rugTexture(),1));
  rug.receiveShadow=true;
  cylinder(scene,matte(0xc2a680),0,-.006,0,radius,radius,.0117);
  const binding=add(scene,new T.TorusGeometry(radius-.003,.0034,8,192),matte(0xf3dab3),0,-.002,0);
  binding.rotation.x=PI/2;
  const seam=add(scene,new T.RingGeometry(radius-.002,radius+.03,160).rotateX(-PI/2),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,map:paint(64,64,(ctx)=>{
      const g=ctx.createRadialGradient(32,32,29,32,32,32);
      g.addColorStop(0,'#2c0e00ae');g.addColorStop(.58,'#2c0e0022');g.addColorStop(1,'#2c0e0000');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
    }),
  }),0,-.0108,0);
  seam.renderOrder=1;
  makeInterior(scene,shadow);
  const yarn=makeYarn(scene,shadow);
  const bowl=makeBowl(scene,shadow);
  const contact=catShadow(scene,shadow);
  const target=new T.Group();scene.add(target);
  const ringMaterial=new T.MeshBasicMaterial({color:0xfff6da,opacity:0,transparent:true,depthWrite:false});
  add(target,new T.RingGeometry(.028,.032,64).rotateX(-PI/2),ringMaterial);
  const dust=makeDust(scene,gradient);
  let pulse=0;
  return {
    yarn,bowl,
    point(p) {target.position.set(p.x,.001,p.z);pulse=1;},
    update(cat,time,dt) {
      contact(cat);
      pulse=Math.max(0,pulse-dt*1.28);target.visible=pulse>0;
      ringMaterial.opacity=pulse;target.scale.setScalar(1.9-pulse*1.4);
      dust.position.y=Math.sin(time*.53)*.018; dust.rotation.y=time*.035;
      yarn.update(dt);
      bowl.update(time,dt);
    }
  };
}

// Furniture is on the perimeter, beyond the camera's orbit and the kitten's walking area.
function makeInterior(scene,shadow) {
  const ivory=matte(0xffe7c5),wood=matte(0xc28653),trim=matte(0xeac393),cream=matte(0xfff6df);
  const leafView=new T.MeshBasicMaterial({map:treeTexture(),color:new T.Color(1.54,1.38,1.68)});
  const curtain=new T.MeshStandardMaterial({color:0xfff3d9,emissive:0x3e301e,side:T.DoubleSide});
  const pane=new T.PlaneGeometry(1.81,.86);
  for(let j=0;j<4;j++) {
    const side=new T.Group();side.rotation.y=j*PI/2;scene.add(side);
    const wallColor=j===0?0xf8e6c9:j===2?0xe8d6bc:0xf6dec0;
    box(side,matte(wallColor),0,.94,-1.256,2.53,2,.035);
    box(side,trim,0,.026,-1.213,2.46,.088,.05,.008);
    box(side,ivory,0,.067,-1.21,2.46,.012,.061,.004);
    shadow(side,0,-.0104,-1.19,4,.32,.58);
    if(j===0||j===1) {
      add(side,pane,leafView,-.304,.544,-1.22);
      for(const x of [-1.191,-.75,-.312,.13,.56]) box(side,cream,x,.54,-1.19,.034,.89,.04,.002);
      for(const y of [.117,.528,.952]) box(side,cream,-.304,y,-1.187,1.762,.035,.05,.003);
      box(side,trim,-.3,.084,-1.16,1.84,.046,.146,.009);
      box(side,ivory,-.3,.106,-1.16,1.84,.018,.15,.006);
      for(const s of [-1,1]) {
        const g=new T.PlaneGeometry(.345,1.28,80,8);
        const a=g.attributes.position;
        for(let i=0;i<a.count;i++) {
          const x=a.getX(i), y=a.getY(i), f=x*105;
          a.setXYZ(i,x*(1.07+.125*Math.sin(y*6))+.012*Math.sin(y*4+f*.13),y+.009*Math.sin(f+.4),.027*Math.sin(f)+.007*Math.cos(f*2+y*3));
        }
        g.computeVertexNormals();add(side,g,curtain,s*.768-.29,.657,-1.031);
      }
    } else {
      for(let i=-6;i<=6;i++)box(side,ivory,i*.19,.34,-1.23,.011,.54,.03,.004);
      box(side,ivory,0,.6,-1.203,2.46,.033,.061,.006);
    }
  }
  const shelf=new T.Group();shelf.position.set(.733,-.011,-.87);shelf.rotation.y=-.12;scene.add(shelf);
  box(shelf,matte(0x8e5737),0,.244,-.105,.665,.326,.016);
  for(const x of [-.296,.296]) for(const z of [-.084,.084]) cylinder(shelf,wood,x,.043,z,.023,.017,.088);
  for(const x of [-.333,-.02,.333])box(shelf,wood,x,.25,0,.026,.344,.27,.006);
  for(const y of [.089,.419])box(shelf,trim,0,y,0,.714,.033,.295,.006);
  box(shelf,wood,.15,.249,0,.34,.023,.27,.005);
  shadow(shelf,0,.001,0,1.3,.65,.74);
  for(let i=0;i<6;i++) {
    const h=.145+.1*rand();
    const book=box(shelf,matte([0x80614b,0xe5c28a,0xc47952,0x6a8675,0xede0b9,0x94aaa1][i]),-.284+i*.037,.106+h/2,.053,.035,h,.156,.004);
    box(book,ivory,0,h*.33,.078,.027,.006,.002);
    box(book,ivory,0,-h*.23,.078,.03,.015,.002);
  }
  for(const y of [.173,.327]) {
    box(shelf,wood,.156,y,.033,.302,.135,.21,.008);
    box(shelf,trim,.156,y,.14,.299,.13,.016,.006);
    add(shelf,new T.SphereGeometry(.015,16,12),matte(0x825336),.156,y,.15);
  }
  plant(scene,-.603,-.568,.84,shadow);
  plant(scene,.94,.59,1.24,shadow);
  plant(scene,-.62,.83,1.3,shadow);
  // A favourite cushion and a pair of books on the far side of the mat.
  const cushion=box(scene,matte(0xf0b877),.366,.03,-.567,.347,.081,.264,.039);
  cushion.rotation.y=-.38;
  box(cushion,matte(0xffdea7),0,0,0,.353,.013,.266,.0065);
  box(cushion,matte(0xffe8c9),.012,.057,-.018,.304,.057,.207,.026).rotation.y=.11;
  shadow(scene,.363,-.0102,-.555,.74,.54,.68);
  for(let i=0;i<3;i++) {
    const book=box(scene,matte([0x987461,0x8dabad,0xe1b482][i]),-.45,.007+i*.034,-.787,.266,.033,.185,.004);
    box(book,cream,0,0,0,.26,.026,.187);book.rotation.y=.15+i*.11;
  }
}

function plant(scene,x,z,k,shadow) {
  const pot=new T.Group();scene.add(pot);pot.position.set(x,-.011,z);pot.scale.setScalar(k);
  const ceramic=matte(0xffdfb6),sage=matte(0x788f49);
  cylinder(pot,ceramic,0,.09,0,.108,.078,.18);
  cylinder(pot,matte(0x75432c),0,.179,0,.103,.103,.008);
  cylinder(pot,ceramic,0,.173,0,.114,.112,.019);
  const rib=new T.CylinderGeometry(.0025,.0025,.157,6);
  const ribs=[];
  for(let i=0;i<62;i++)ribs.push(rib.clone().rotateX(.169).translate(0,.088,.092).rotateY(i*TAU/62));
  add(pot,mergeGeometries(ribs),ceramic);
  const stalks=[];
  for(let i=0;i<17;i++) {
    const angle=i*2.4,h=.22+rand()*.27,d=.036+rand()*.12;
    const start=new V(Math.cos(angle)*d,h,Math.sin(angle)*d);
    stalks.push(cord([new V(0,.148,0),new V(start.x*.23,h*.6+.076,start.z*.23),start],.0023,8));
    const geo=new T.PlaneGeometry(1,1,10,14),p=geo.attributes.position;
    const length=.09+rand()*.11;
    for(let j=0;j<p.count;j++) {
      const t=p.getY(j)+.5,w=p.getX(j)*Math.sin(t*PI)**.7;
      p.setXYZ(j,w*length*.63,.059*Math.sin(t*3.58)-Math.abs(w)*.028,t*length);
    }
    geo.computeVertexNormals();
    const leaf=add(pot,geo,matte([0x6e963f,0x91ad51,0x638e51,0x578352][i%4],{side:T.DoubleSide}),...start);
    leaf.rotation.order='YXZ';leaf.rotation.y=PI/2-angle;leaf.rotation.x=.54-rand()*.98;
  }
  add(pot,mergeGeometries(stalks),sage);
  shadow(pot,0,.001,0,.5,.35,.73);
}

function makeYarn(scene,shadow) {
  const center=new V(-.234,.035,.107),r=.036;
  const ball=new T.Group();ball.position.copy(center);scene.add(ball);
  const yarn=matte(0xdc5847),shade=matte(0xaa443b);
  const core=add(ball,new T.SphereGeometry(r*.96,40,32),shade);core.castShadow=true;
  const strands=[];
  for(let i=0;i<11;i++) {
    const q=new T.Quaternion().setFromEuler(new T.Euler(i*.653,i*1.512,i*1.5));
    for(let j=-5;j<=5;j++) {
      const dy=j*.00236,rad=Math.sqrt((r-.0013+i*.00022)**2-dy*dy);
      strands.push(new T.TorusGeometry(rad,.00126,6,48).translate(0,0,dy).applyQuaternion(q));
    }
  }
  const wound=add(ball,mergeGeometries(strands),yarn);wound.receiveShadow=true;
  const line=[[-.254,.021,.099],[-.278,.002,.115],[-.299,.002,.157],[-.249,.002,.188],[-.201,.002,.19],[-.175,.002,.174],[-.197,.002,.162],[-.216,.002,.182],[-.193,.002,.217],[-.132,.002,.23],[-.106,.002,.246]];
  const loose=add(scene,cord(line.map(p=>new V(...p)),.002,120),yarn);loose.castShadow=true;
  shadow(scene,center.x,.00035,center.z,.167,.117,.48);
  shadow(scene,center.x,.00046,center.z,.073,.065,.54);
  let roll=0;
  return {center,r,play(){roll=1.9;},update(dt){roll=Math.max(0,roll-dt);ball.rotation.z=roll*Math.sin(roll*9)*.31;ball.position.y=center.y+Math.abs(Math.sin(roll*7))*.007*roll;}};
}

// A shallow glazed dish. The staggered handfuls are removed in time with
// the library's three-quarter-Hz bite cycle, leaving the plate underneath.
function makeBowl(scene,shadow){
  const bowl=new T.Group();scene.add(bowl);bowl.visible=false;
  shadow(bowl,0,.00054,0,.188,.17,.62);
  const glaze=matte(0xe47e59,{roughness:.29}), porcelain=matte(0xffedc9,{roughness:.28});
  const profile=[[0,.002],[.047,.002],[.051,.003],[.061,.018],[.061,.021],
    [.059,.023],[.056,.023],[.054,.021],[.047,.012],[.044,.01],[0,.01]];
  for(const [section,mat] of [[profile.slice(0,6),glaze],[profile.slice(5),porcelain]]){
    const dish=add(bowl,new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),64),mat);
    dish.castShadow=dish.receiveShadow=true;
  }
  add(bowl,new T.TorusGeometry(.052,.0018,8,64),porcelain,0,.0057).rotation.x=PI/2;
  const dots=[];
  for(let j=0;j<20;j++)dots.push(new T.SphereGeometry(.0023,8,6).translate(0,.013,.0573).rotateY(j*TAU/20));
  add(bowl,mergeGeometries(dots),porcelain);
  const pieces=69, bites=new T.InstancedMesh(new T.IcosahedronGeometry(.0058,1),matte(0xffffff),pieces);
  const bit=new T.Object3D();
  for(let i=0;i<pieces;i++){
    const a=i*2.4,layer=i<46?0:i<64?1:2;
    const r=layer===0?.0066*Math.sqrt(i):layer===1?.007*Math.sqrt(i-46):.007*Math.sqrt(i-64);
    bit.position.set(Math.sin(a)*r,.014+.007*layer+rand()*.002,Math.cos(a)*r);
    bit.rotation.set(rand()*.7,a,rand()*.5);bit.scale.set(.83+rand()*.36,.71,.9+rand()*.36);
    bit.updateMatrix();bites.setMatrixAt(i,bit.matrix);
    bites.setColorAt(i,new T.Color([0x9b5031,0xc07542,0x7f4229,0xe59158,0xb86536][i%5]));
  }
  bites.receiveShadow=true;bowl.add(bites);
  let size=1,progress=0,serving=false,start=Infinity;
  return {
    serve(cat){
      const legs=cat.state.legs;
      const reach=cat.motion.cfg.legLen*.55-(cat.params.juv?.009:0);
      size=cat.params.size;
      bowl.position.copy(legs[0].contact).lerp(legs[1].contact,.5).setY(0);
      bowl.position.x+=Math.sin(cat.heading)*reach;bowl.position.z+=Math.cos(cat.heading)*reach;
      start=Infinity;serving=true;progress=0;bowl.visible=true;
    },
    eat(time){start=time;},
    clear(immediate=false){serving=false;if(immediate){progress=0;bowl.visible=false;}},
    update(time,dt){
      if(!bowl.visible)return;
      progress=T.MathUtils.clamp(progress+(serving?1:-1)*dt*3.8,0,1);
      if(!progress&&!serving){bowl.visible=false;return;}
      bowl.scale.setScalar(Math.max(.001,size*progress*(2-progress)));
      const t=time-start;
      bites.count=t<1.7?pieces:t<3?46:t<4.35?24:t<5.38?6:0;
    }
  };
}

function makeDust(scene,gradient) {
  const positions=[];
  for(let i=0;i<152;i++)positions.push(rand()*2-1,rand()*.71+.033,rand()*1.5-1.1);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const dust=new T.Points(geo,new T.PointsMaterial({size:.004,map:gradient,transparent:true,opacity:.38,depthWrite:false,blending:T.AdditiveBlending,color:0xffedbd}));
  scene.add(dust);return dust;
}

// Project the live paw contacts and low parts of the skeleton onto the rug.
function catShadow(scene,make) {
  const makeOne=()=>make(scene,0,.00031,0,1,1,.4);
  const paws=Array.from({length:4},makeOne);
  const points=['pelvis','spine2','chest','neck1','head','tail1','tail3','tail5','tail7','tail9'];
  const soft=points.map(makeOne),p=new V();
  return cat=>{
    const s=cat.params.size;
    const at=(o,v,w,d,a)=>{
      o.visible=a>.005 && Math.hypot(v.x,v.z)<.501;
      o.position.set(v.x,.00031,v.z);o.rotation.y=cat.heading;
      o.scale.set(w*s,1,d*s);o.material.opacity=a;
    };
    cat.state.legs.forEach(({contact},i)=>at(paws[i],contact,.092,.112,.61*Math.max(0,1-contact.y/(.05*s))));
    points.forEach((name,i)=>{
      p.setFromMatrixPosition(cat.render.skeleton.byName[name].matrixWorld);
      const h=p.y/s,tail=i>=5,w=(tail?.057:.188)+.63*h;
      at(soft[i],p,w,1.28*w,tail?.39*Math.max(0,1-h/.079):.48*Math.max(0,1-h/.295));
    });
  };
}
