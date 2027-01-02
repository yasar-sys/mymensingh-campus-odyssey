import * as T from 'three';
import {createCloth, solveLeg, roadFootprintClear, footprintPolygonClear} from './simulation.js';
import {createGroundIK, installPresentation} from './presentation.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {coarse as isCoarse, built as campusBuilt, step as ldStep, done as ldDone, modelProgress, weakDevice, startQuality, watchContext, adapt as adaptQuality, frame as bootFrame} from './boot.js';

await ldStep(5,'Initializing renderer');
const R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
let prCap=isCoarse?1.5:1.75;
R.setPixelRatio(Math.min(devicePixelRatio,prCap));R.setSize(innerWidth,innerHeight);
R.shadowMap.enabled=true;R.shadowMap.autoUpdate=false;R.shadowMap.type=T.PCFSoftShadowMap;
document.body.prepend(R.domElement);
const cam=new T.PerspectiveCamera(50,innerWidth/innerHeight,.3,1500);
const ctl=new OrbitControls(cam,R.domElement);ctl.enableDamping=true;ctl.maxPolarAngle=1.52;ctl.maxDistance=420;

let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const mats={};
const M=c=>mats[c]||(mats[c]=new T.MeshLambertMaterial({color:c}));
const out=new T.Scene(),cls=new T.Scene(),cor=new T.Scene();


/* instanced primitives: one draw call per shape+colour+scene */
const geo={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(.5,.5,1,14),ball:new T.IcosahedronGeometry(.5,1),hex:new T.CylinderGeometry(.5,.5,1,6),leaf:new T.ConeGeometry(.5,1,4)};
let frame=null;const bins=new Map(),dummy=new T.Object3D();dummy.rotation.order='YXZ';
function put(sc,g,c,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0){
  const k=sc.id+g+c;if(!bins.has(k))bins.set(k,{sc,g,c,l:[]});
  dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();const mm=dummy.matrix.clone();if(frame&&sc===out)mm.premultiply(frame);bins.get(k).l.push(mm);
}
const box=(sc,c,x,y,z,sx,sy,sz,ry,rx,rz)=>put(sc,'box',c,x,y,z,sx,sy,sz,ry,rx,rz);
const cyl=(sc,c,x,y,z,d,h)=>put(sc,'cyl',c,x,y,z,d,h,d);

/* facades painted on canvas; second canvas holds lit windows for night */
const facadeMats=[],cache={};
const BRICK='#b4482f',TRIM='#e4e2da',FH=3.4;
function facade(style,bays,floors){
  const key=style+bays+'_'+floors;if(cache[key])return cache[key];
  const W=64,H=64,c=document.createElement('canvas'),e=document.createElement('canvas');
  c.width=e.width=bays*W;c.height=e.height=floors*H;
  const g=c.getContext('2d'),l=e.getContext('2d'),q=(c.mask=Object.assign(document.createElement('canvas'),{width:c.width,height:c.height})).getContext('2d');q.fillStyle='#000';q.fillRect(0,0,c.width,c.height);l.fillStyle='#000';l.fillRect(0,0,e.width,e.height);
  const base=style=='white'?'#d9dcdc':style=='greyw'?'#b7bec2':style=='gallery'?'#c5665a':style=='admin'?'#e6e0c6':BRICK;g.fillStyle=base;g.fillRect(0,0,c.width,c.height);
  if(style=='acad'||style=='hostel'||style=='plain')for(let y=0;y<c.height;y+=4)for(let x=(y%8)*1.5;x<c.width;x+=12){g.fillStyle=`rgba(${rnd()<.5?'60,15,5':'255,170,130'},${rnd()*.18})`;g.fillRect(x,y,11,3);}
  const win=(x,y,w,h)=>{q.fillStyle='#fff';q.fillRect(x+2,y+2,w-4,h-4);g.fillStyle='#202c35';g.fillRect(x,y,w,h);g.fillStyle='#46606f';g.fillRect(x+2,y+2,w/2-3,h-4);if(rnd()<.45){l.fillStyle=rnd()<.7?'#ffc873':'#dceaff';l.fillRect(x+2,y+2,w-4,h-4);}};
  for(let f=0;f<floors;f++)for(let b=0;b<bays;b++){
    const x=b*W,y=f*H;
    if(style=='admin'){
      win(x+3,y+8,26,32);win(x+35,y+8,26,32);g.fillStyle='#cfc8ac';g.fillRect(x+29,y,6,H);g.fillStyle='#8f8a74';g.fillRect(x,y+42,W,3);g.fillRect(x,y+4,W,3);
    }else if(style=='greyw'){
      g.fillStyle='#a3abb0';g.fillRect(x,y,8,H);g.fillRect(x,y+H-4,W,4);
      if(b%3==2){win(x+18,y+18,11,30);win(x+40,y+18,11,30);}else{win(x+18,y+10,34,10);win(x+18,y+24,34,30);g.fillStyle='#222';g.fillRect(x+34,y+10,2,44);}
    }else if(style=='gallery'){
      if(b%4!=3){g.fillStyle='#ded3b0';g.fillRect(x,y+4,W,H-4);win(x+10,y+10,20,26);g.fillStyle='#6b3f28';g.fillRect(x+40,y+8,14,36);
       g.fillStyle='#c3c8ca';g.fillRect(x,y+38,W,22);g.fillStyle='#6f767a';for(let i=4;i<W;i+=15)g.fillRect(x+i,y+44,10,9);if(b%2==0){g.fillStyle='#c3c8ca';g.fillRect(x,y,6,H);}}
      else{g.fillStyle=TRIM;g.fillRect(x,y+H-3,W,3);}
    }else if(style=='acad'){
      if(f==0){g.fillStyle=TRIM;g.fillRect(x+10,y+8,44,44);win(x+14,y+12,36,36);}
      else{win(x+15,y+2,34,10);win(x+15,y+15,34,29);g.fillStyle=TRIM;g.fillRect(x+15,y+45,34,19);g.fillStyle='#b9bfc2';g.fillRect(x+31,y,3,H);g.fillStyle='#8a8f90';g.fillRect(x+13,y+44,38,3);if(f>=floors-2){g.fillStyle='rgba(70,35,20,.85)';for(let i=15;i<50;i+=6)g.fillRect(x+i,y+2,1,42);for(let j=4;j<44;j+=6)g.fillRect(x+15,y+j,34,1);}}
    }else if(style=='hostel'){
      g.fillStyle='#dedbd2';g.fillRect(x+9,y,46,H);
      win(x+15,y+8,15,38);win(x+35,y+8,13,28);
      g.fillStyle='#f0eee8';g.fillRect(x+9,y+44,46,11);g.fillStyle='#8a8a86';for(let i=12;i<54;i+=8)g.fillRect(x+i,y+47,4,5);
      if(rnd()<.3){g.fillStyle=['#3d6fa8','#c9495b','#d8b04a','#4a8a62'][rnd()*4|0];g.fillRect(x+14+rnd()*20,y+32,12,13);}
    }else if(style=='white'){
      win(x+18,y+14,26,32);g.fillStyle='#b9bfc2';g.fillRect(x+4,y,4,H);g.fillRect(x,y+H-4,W,4);
    }else{g.fillStyle=TRIM;g.fillRect(x,y+H-3,W,3);if(b%3==1){g.fillStyle=TRIM;g.fillRect(x+18,y+14,28,30);win(x+21,y+17,22,24);}}
  }
  const tx=cv=>{const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;};
  const m=new T.MeshLambertMaterial({map:tx(c),emissive:0xffffff,emissiveMap:tx(e),emissiveIntensity:0});facadeMats.push(m);
  return cache[key]=m;
}

/* buildings */
const architecturalBuildings=[];
let riding=false,talkUntil=0,pcModel=null;
const autoGates=[];
let minarAt=null;
const solids=[],trunks=[],gate={open:0,want:0,leaves:[]};let upgrade=()=>{},draw=()=>R.render(scene,cam);
const trunk=(x,z)=>{const q=new T.Vector3(x,0,z);if(frame)q.applyMatrix4(frame);trunks.push([q.x,q.z]);};
const solid=(x,z,w,d,a=0)=>solids.push([x,z,w/2,d/2,Math.cos(a),Math.sin(a)]);
/* map pixel to metres: satellite screenshot, north is -z */
const P=(px,py)=>[(px-420)*.22,(py-580)*.22];
function at(x,z,a){frame=new T.Matrix4().makeRotationY(a).setPosition(x,0,z);}
function B(px,py,pw,pd,deg,floors,front,side=front){const[x,z]=P(px,py),a=deg*Math.PI/180,w=pw*.22,d=pd*.22;at(x,z,a);block(0,0,w,d,floors,front,side);frame=null;solid(x,z,w,d,a);}
function block(x,z,w,d,floors,front,side=front){
  const h=floors*FH,bx=Math.max(2,Math.round(w/3.6)),bz=Math.max(2,Math.round(d/3.6));
  const roof=M('#8d8a84');
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),[facade(side,bz,floors),facade(side,bz,floors),roof,roof,facade(front,bx,floors),facade(front,bx,floors)]);
  m.position.set(x,h/2,z);if(frame)m.applyMatrix4(frame);m.castShadow=m.receiveShadow=true;out.add(m);architecturalBuildings.push(m);
  box(out,TRIM,x,h+.35,z,w+1,.7,d+1);box(out,'#77756f',x,h+.75,z,w-.8,.15,d-.8);
  for(let i=0;i<3;i++){const tx=x-w/4+i*2.1,tz=z-d/4;cyl(out,'#26282a',tx,h+1.9,tz,1.7,2);}
  box(out,'#dcd9d0',x+w/4,h+2,z+d/5,4.5,2.6,4);box(out,TRIM,x+w/4,h+3.45,z+d/5,5.2,.35,4.7);
  /* relief: brick fins on academic faces */
  const fin=(style,n,len,f)=>{if(style!='acad')return;for(let i=0;i<=n;i++)f(-len/2+i*len/n);};
  for(const s of[1,-1]){
    fin(front,bx,w,u=>box(out,'#a9412b',x+u,(h-FH)/2,z+s*(d/2+.3),.75,h-FH,.6));
    fin(side,bz,d,u=>box(out,'#a9412b',x+s*(w/2+.3),(h-FH)/2,z+u,.6,h-FH,.75));
  }
}
/* north building by the road */
/* library block, west */

/* CE building */

/* signboard (admin) building facing the road */
/* stepped outline from the drone view: full-width front, narrower rear */
B(686,484,130,48,131,4,'admin','acad');B(650,516,94,48,131,4,'acad');
/* EEE building */

/* MEC Hall Two */
B(143,682,160,62,-30,5,'hostel','plain');B(165,778,62,105,-32,5,'plain','hostel');B(104,856,52,95,-45,5,'plain','hostel');B(140,925,165,72,-30,5,'hostel','plain');B(60,885,55,80,-30,5,'plain');

/* ground, lawns, roads */
await ldStep(15,'Building ground & walkways');
const flat=(c,x,z,w,d,y=0,sc=out)=>box(sc,c,x,y-.1,z,w,.2,d);
function ground(c,w,d,y,x=0,z=0){const m=new T.Mesh(new T.PlaneGeometry(w,d),M(c));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;out.add(m);return m;}
ground('#5c8f38',1400,1400,-.3);
const px2=l=>l.map(p=>P(...p));
const edge=px2([[802,446],[950,620],[950,800],[770,890],[600,1005],[475,1064],[415,1076],[170,1035],[-10,900],[0,720],[30,520],[120,320],[156,44],[202,7],[338,25],[484,75],[640,258],[718,350]]);
const unused=([[640,258],[505,95],[345,75],[215,80],[170,245],[120,320],[30,520],[0,720],[-10,900],[170,1035],[420,1065],[600,1005],[770,890],[950,800],[950,620],[695,322]]);
{const sh=new T.Shape(edge.map(([x,z])=>new T.Vector2(x,-z)));const m=new T.Mesh(new T.ShapeGeometry(sh),M('#578f37'));m.rotation.x=-Math.PI/2;m.position.y=-.05;m.receiveShadow=true;out.add(m);}
const inside=(x,z)=>{let r=false;for(let i=0,j=edge.length-1;i<edge.length;j=i++){const[a,b]=edge[i],[c,d]=edge[j];if(b>z!=d>z&&x<(c-a)*(z-b)/(d-b)+a)r=!r;}return r;};
const lines=[],roadsideShops=[];
const libraryLane=[[-102.0,109.0],[-101.5,64.5],[-93.0,-12.7],[-75.7,-55.1],[-63.7,-116.4],[-64.6,-138.6]];
const junctionRoad=[[52.6,-65.2],[16.6,-106.3],[-17.2,-124.8],[-67.7,-128.9],[-82.3,-140.2],[-19.2,-156.5],[37.5,-166.1],[63.4,-168.6],[69.3,-154.8],[51.2,-142.7],[41.7,-124.5],[41.6,-106.0],[49.5,-91.8],[63.7,-74.7]];
const clearShop=(x,z,w,d,r=0)=>roadFootprintClear(x,z,w,d,r,[...lines,...libraryLane.slice(1).map((p,i)=>[...libraryLane[i],...p,2.75])])&&footprintPolygonClear(x,z,w,d,r,junctionRoad);
const shopSolid=(x,z,w,d,r=0)=>{solid(x,z,w,d,r);roadsideShops.push({x,z,w,d,r});};
function path(pts,w,c='#77746e',y=.04){for(let i=0;i<pts.length-1;i++){const[a,b]=pts[i],[e,f]=pts[i+1],dx=e-a,dz=f-b,L=Math.hypot(dx,dz);box(out,c,(a+e)/2,y+i*.001,(b+f)/2,w,.05,L+w*.6,Math.atan2(dx,dz));lines.push([a,b,e,f,w/2]);}}
const onLine=(x,z,p)=>lines.some(([a,b,c,d,h])=>{const dx=c-a,dz=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a-t*dx,z-b-t*dz)<h+p;});
/* campus walkways: dark paving traced from the 2D campus map, with a pale kerb */
const WALK_EDGE=[[[[-47.73,-20.91],[-47.55,-20.85],[-47.48,-20.69],[-47.18,-13.07],[-47.18,-13.04],[-46.33,-5.33],[-46.33,-5.3],[-45.06,1.79],[-45.05,1.82],[-43.91,6.1],[-43.9,6.13],[-41.75,12.07],[-41.74,12.1],[-37.95,20.61],[-37.94,20.64],[-34.91,26.52],[-34.89,26.55],[-31.83,31.51],[-38.11,37.99],[-50.01,49.4],[-50.04,49.43],[-50.07,49.47],[-50.09,49.51],[-50.11,49.54],[-50.51,50.45],[-50.52,50.49],[-50.54,50.53],[-50.54,50.57],[-50.55,50.61],[-50.55,50.65],[-50.54,50.69],[-50.54,50.73],[-50.3,51.79],[-50.29,51.84],[-50.27,51.88],[-50.24,51.92],[-50.22,51.96],[-50.19,52.0],[-49.72,52.49],[-49.68,52.52],[-49.64,52.55],[-49.6,52.58],[-49.56,52.6],[-48.83,52.88],[-48.79,52.89],[-48.75,52.9],[-48.71,52.91],[-48.67,52.91],[-48.63,52.91],[-48.59,52.9],[-48.55,52.89],[-47.3,52.55],[-47.26,52.53],[-47.22,52.51],[-47.18,52.49],[-47.15,52.46],[-47.11,52.44],[-29.25,35.08],[-29.02,35.02],[-23.46,40.63],[-23.44,40.65],[-16.76,46.45],[-16.73,46.47],[-6.34,54.34],[-0.14,59.5],[-0.1,59.53],[3.07,61.63],[3.1,61.65],[3.13,61.67],[4.99,62.53],[6.06,67.05],[6.07,67.09],[6.09,67.13],[6.11,67.17],[6.13,67.21],[6.15,67.24],[6.18,67.27],[7.03,68.09],[7.06,68.11],[7.09,68.14],[7.13,68.16],[7.17,68.18],[7.21,68.19],[7.24,68.2],[8.58,68.5],[8.63,68.51],[8.67,68.52],[8.71,68.51],[8.76,68.51],[8.8,68.5],[8.84,68.49],[10.12,67.99],[10.16,67.97],[10.2,67.95],[10.24,67.93],[10.27,67.9],[10.3,67.87],[10.33,67.83],[11.11,66.74],[11.13,66.7],[11.15,66.66],[11.17,66.62],[11.18,66.58],[11.19,66.54],[11.31,65.59],[11.32,65.55],[11.31,65.51],[11.31,65.46],[10.91,63.0],[10.99,62.81],[12.94,62.05],[12.97,62.04],[13.0,62.02],[15.73,60.42],[15.77,60.4],[25.81,52.89],[25.84,52.87],[32.31,47.25],[32.35,47.21],[37.84,41.21],[38.09,41.27],[49.88,53.77],[49.92,53.8],[49.96,53.83],[50.0,53.86],[50.04,53.88],[50.09,53.89],[51.13,54.19],[51.18,54.2],[51.23,54.21],[51.27,54.21],[51.32,54.2],[51.37,54.19],[51.41,54.18],[51.45,54.16],[51.49,54.14],[52.36,53.59],[52.39,53.57],[52.43,53.54],[52.46,53.52],[52.48,53.48],[52.5,53.45],[52.52,53.41],[52.54,53.38],[52.55,53.34],[52.78,52.52],[52.79,52.48],[52.8,52.44],[52.8,52.4],[52.8,52.36],[52.79,52.32],[52.78,52.28],[52.77,52.24],[52.49,51.51],[52.48,51.47],[52.45,51.43],[52.43,51.39],[52.4,51.36],[40.16,38.37],[40.1,38.08],[46.32,28.86],[53.27,27.88],[53.31,27.88],[56.93,27.1],[56.99,27.08],[63.65,24.59],[63.7,24.57],[68.46,22.1],[68.51,22.07],[71.37,20.07],[71.4,20.04],[71.43,20.02],[73.74,17.74],[73.77,17.71],[73.79,17.68],[75.63,15.07],[75.66,15.03],[75.68,14.99],[77.39,11.03],[77.41,10.99],[77.42,10.95],[78.43,6.22],[78.43,6.18],[78.44,6.14],[78.67,0.69],[78.67,0.64],[78.19,-5.4],[78.19,-5.44],[77.2,-11.21],[77.19,-11.25],[75.73,-16.43],[75.72,-16.47],[73.77,-21.31],[73.75,-21.35],[70.85,-26.8],[70.93,-26.93],[79.81,-33.25],[79.85,-33.28],[79.89,-33.32],[79.92,-33.36],[80.76,-34.56],[80.78,-34.59],[80.8,-34.63],[80.82,-34.67],[80.83,-34.72],[80.84,-34.76],[81.02,-36.24],[81.03,-36.28],[81.03,-36.32],[81.02,-36.36],[81.01,-36.4],[81.0,-36.44],[80.62,-37.6],[80.6,-37.65],[80.57,-37.69],[80.55,-37.73],[80.51,-37.77],[79.5,-38.83],[79.47,-38.86],[79.44,-38.88],[79.41,-38.9],[79.37,-38.92],[79.34,-38.94],[78.19,-39.38],[78.14,-39.39],[78.09,-39.4],[78.04,-39.41],[77.99,-39.41],[76.53,-39.29],[76.49,-39.29],[76.44,-39.28],[76.4,-39.26],[76.35,-39.24],[76.31,-39.22],[66.27,-32.27],[66.14,-32.24],[62.49,-35.64],[62.46,-35.67],[62.43,-35.69],[62.4,-35.71],[55.75,-39.34],[51.51,-42.38],[45.9,-48.7],[45.87,-48.82],[56.54,-57.76],[56.57,-57.79],[56.6,-57.83],[56.63,-57.87],[56.66,-57.91],[56.99,-58.61],[57.0,-58.65],[57.02,-58.69],[57.02,-58.73],[57.03,-58.77],[57.03,-58.81],[57.03,-58.85],[56.95,-59.71],[56.94,-59.75],[56.93,-59.8],[56.91,-59.85],[56.89,-59.89],[56.86,-59.93],[56.4,-60.55],[56.37,-60.59],[56.33,-60.62],[56.29,-60.65],[56.25,-60.68],[56.21,-60.7],[55.41,-61.03],[55.37,-61.05],[55.33,-61.06],[55.29,-61.06],[55.24,-61.07],[55.2,-61.07],[55.16,-61.06],[55.11,-61.05],[53.98,-60.72],[53.94,-60.7],[53.9,-60.68],[53.86,-60.66],[53.82,-60.63],[42.2,-51.16],[38.93,-51.67],[38.88,-51.67],[38.83,-51.67],[35.19,-51.45],[35.14,-51.44],[28.7,-50.32],[28.66,-50.31],[22.73,-48.67],[22.58,-48.72],[22.52,-48.88],[23.37,-54.53],[23.38,-54.58],[23.38,-54.62],[23.37,-54.66],[23.36,-54.71],[23.35,-54.75],[23.33,-54.79],[23.31,-54.83],[23.29,-54.87],[23.26,-54.9],[23.23,-54.93],[23.2,-54.96],[23.16,-54.98],[23.12,-55.0],[23.08,-55.02],[23.04,-55.03],[23.0,-55.04],[3.38,-58.12],[3.34,-58.12],[3.29,-58.12],[3.25,-58.12],[3.2,-58.11],[3.16,-58.1],[3.12,-58.08],[3.08,-58.06],[3.05,-58.04],[3.01,-58.01],[2.98,-57.98],[2.95,-57.94],[2.93,-57.91],[2.91,-57.87],[2.89,-57.83],[2.87,-57.79],[2.87,-57.74],[0.08,-40.85],[-0.18,-40.6],[-10.11,-42.01],[-18.2,-43.77],[-25.06,-45.87],[-32.36,-49.33],[-32.84,-52.27],[-32.42,-54.75],[-30.79,-57.41],[-26.94,-61.68],[-23.12,-65.36],[-18.52,-69.3],[5.24,-88.17],[12.6,-93.74],[18.24,-97.18],[18.26,-97.19],[23.86,-101.1],[23.89,-101.12],[23.92,-101.15],[23.95,-101.19],[23.98,-101.22],[24.55,-102.12],[24.57,-102.16],[24.59,-102.2],[24.6,-102.25],[24.61,-102.29],[24.62,-102.34],[24.61,-102.39],[24.53,-103.55],[24.53,-103.59],[24.52,-103.63],[24.5,-103.67],[24.49,-103.71],[24.47,-103.75],[24.45,-103.78],[24.42,-103.81],[23.73,-104.61],[23.7,-104.64],[23.67,-104.67],[23.64,-104.7],[23.61,-104.72],[23.57,-104.73],[23.53,-104.75],[23.49,-104.76],[22.35,-105.02],[22.31,-105.02],[22.27,-105.03],[22.23,-105.03],[22.19,-105.02],[22.15,-105.02],[22.11,-105.01],[21.43,-104.78],[21.39,-104.77],[21.35,-104.75],[21.31,-104.72],[15.8,-100.9],[11.25,-98.21],[11.21,-98.19],[6.86,-95.02],[6.85,-95.01],[-19.59,-74.17],[-19.6,-74.15],[-27.5,-67.35],[-27.53,-67.32],[-33.36,-61.3],[-33.38,-61.28],[-33.4,-61.25],[-35.94,-57.65],[-35.96,-57.61],[-35.98,-57.57],[-36.96,-55.2],[-36.98,-55.15],[-36.99,-55.1],[-37.23,-53.7],[-37.24,-53.65],[-37.24,-53.6],[-37.03,-49.68],[-37.1,-49.56],[-56.04,-51.26],[-56.09,-51.26],[-56.15,-51.25],[-57.03,-51.12],[-57.08,-51.11],[-57.12,-51.1],[-57.16,-51.09],[-57.2,-51.06],[-57.23,-51.04],[-57.97,-50.5],[-58.01,-50.47],[-58.04,-50.44],[-58.07,-50.4],[-58.09,-50.37],[-58.12,-50.33],[-58.52,-49.47],[-58.54,-49.43],[-58.55,-49.39],[-58.56,-49.34],[-58.56,-49.3],[-58.56,-49.25],[-58.51,-48.33],[-58.5,-48.29],[-58.49,-48.25],[-58.48,-48.21],[-58.46,-48.16],[-58.44,-48.13],[-57.96,-47.34],[-57.94,-47.31],[-57.91,-47.27],[-57.88,-47.24],[-57.84,-47.21],[-57.81,-47.19],[-57.01,-46.72],[-56.97,-46.7],[-56.92,-46.69],[-56.88,-46.67],[-56.83,-46.67],[-40.05,-45.01],[-39.84,-44.83],[-39.86,-44.69],[-43.19,-40.0],[-43.21,-39.97],[-43.22,-39.94],[-44.85,-36.71],[-44.87,-36.68],[-44.88,-36.64],[-46.39,-31.6],[-46.41,-31.55],[-47.22,-27.09],[-47.35,-27.03],[-55.93,-26.62],[-55.98,-26.61],[-56.02,-26.6],[-56.07,-26.58],[-56.12,-26.56],[-57.26,-25.96],[-57.3,-25.94],[-57.34,-25.91],[-57.38,-25.88],[-57.41,-25.84],[-57.43,-25.8],[-58.21,-24.54],[-58.23,-24.5],[-58.24,-24.46],[-58.26,-24.42],[-58.27,-24.37],[-58.27,-24.33],[-58.33,-23.32],[-58.33,-23.27],[-58.33,-23.23],[-58.32,-23.19],[-58.31,-23.14],[-57.98,-22.18],[-57.97,-22.14],[-57.94,-22.1],[-57.92,-22.07],[-57.89,-22.03],[-57.22,-21.27],[-57.19,-21.24],[-57.16,-21.21],[-57.12,-21.19],[-57.08,-21.17],[-56.17,-20.72],[-56.13,-20.7],[-56.09,-20.69],[-56.05,-20.68],[-56.0,-20.67],[-55.96,-20.67]],[[22.98,-42.13],[22.96,-42.18],[22.94,-42.22],[22.92,-42.26],[22.2,-43.27],[22.28,-43.38],[31.09,-45.81],[37.79,-46.76],[39.49,-46.67],[40.94,-46.25],[43.25,-44.4],[47.01,-39.97],[47.04,-39.93],[49.31,-37.77],[49.34,-37.75],[49.37,-37.72],[53.16,-35.16],[53.19,-35.14],[59.12,-31.79],[62.6,-28.32],[62.82,-26.87],[62.83,-26.83],[62.84,-26.79],[62.85,-26.75],[62.87,-26.71],[63.48,-25.64],[63.5,-25.61],[63.53,-25.57],[63.56,-25.54],[63.6,-25.51],[64.55,-24.78],[64.58,-24.76],[64.61,-24.74],[64.65,-24.72],[64.68,-24.71],[66.22,-24.22],[69.09,-19.13],[71.35,-13.22],[72.51,-8.41],[73.43,-1.05],[73.46,4.12],[72.5,9.43],[71.67,11.56],[70.58,13.4],[68.14,16.05],[65.86,17.65],[63.05,19.18],[57.1,21.66],[52.45,22.79],[45.56,23.69],[44.94,23.48],[42.21,21.03],[36.6,15.31],[33.54,10.84],[30.44,4.92],[32.59,-10.34],[32.59,-10.38],[32.59,-10.42],[32.59,-10.47],[32.58,-10.51],[32.57,-10.55],[32.55,-10.6],[32.53,-10.63],[32.5,-10.67],[32.48,-10.7],[32.44,-10.74],[32.41,-10.76],[32.37,-10.79],[32.33,-10.81],[32.29,-10.82],[32.25,-10.84],[32.21,-10.85],[25.02,-11.84],[24.73,-12.1],[23.68,-17.55],[23.22,-23.19],[23.02,-37.85],[23.02,-37.89],[23.01,-37.93],[22.83,-38.85],[23.35,-40.7],[23.36,-40.74],[23.37,-40.79],[23.37,-40.83],[23.37,-40.87],[23.36,-40.91],[23.35,-40.96]],[[-33.57,-42.76],[-33.19,-42.86],[-27.19,-40.15],[-27.13,-40.13],[-19.78,-37.88],[-19.75,-37.87],[-12.96,-36.32],[-12.93,-36.31],[-5.65,-35.11],[-5.63,-35.1],[0.17,-34.42],[0.2,-34.42],[4.2,-34.25],[4.26,-34.25],[9.98,-34.79],[10.05,-34.81],[15.67,-36.14],[17.46,-35.87],[17.61,-35.75],[17.95,-20.73],[17.95,-20.68],[19.01,-12.93],[18.91,-12.76],[18.42,-12.74],[18.37,-12.74],[18.33,-12.73],[18.29,-12.71],[18.24,-12.7],[18.2,-12.67],[18.17,-12.65],[18.13,-12.62],[18.1,-12.59],[18.07,-12.55],[18.05,-12.51],[18.03,-12.47],[18.01,-12.43],[18.0,-12.39],[17.99,-12.34],[17.99,-12.3],[17.75,3.54],[17.75,3.58],[17.76,3.63],[17.77,3.67],[17.78,3.71],[17.8,3.75],[17.82,3.79],[17.85,3.83],[17.88,3.86],[17.91,3.89],[17.95,3.92],[17.99,3.94],[25.99,8.23],[28.92,13.63],[28.95,13.67],[32.35,18.63],[32.39,18.68],[35.95,22.53],[35.97,22.56],[40.26,26.53],[40.3,26.66],[35.44,34.05],[34.16,34.8],[34.12,34.82],[34.09,34.85],[34.06,34.88],[34.03,34.91],[34.0,34.95],[33.98,34.99],[33.96,35.03],[33.95,35.07],[33.94,35.12],[33.75,36.34],[33.51,36.72],[29.47,41.47],[26.58,44.25],[22.01,48.12],[12.38,55.32],[10.28,56.55],[8.72,56.99],[7.97,56.99],[6.1,56.33],[4.85,55.58],[-2.55,49.56],[-2.56,49.55],[-12.92,41.71],[-20.43,35.09],[-24.56,30.73],[-28.07,26.02],[-31.03,20.88],[-34.64,13.17],[-37.46,6.18],[-38.62,2.45],[-39.53,-1.59],[-40.88,-11.09],[-41.26,-15.84],[-41.36,-21.98],[-40.75,-28.69],[-39.24,-34.3],[-37.07,-38.23]]]],
WALK=[[[[-47.65,-21.36],[-47.23,-21.21],[-47.03,-20.81],[-46.73,-13.09],[-45.89,-5.38],[-44.62,1.71],[-43.48,5.98],[-41.33,11.91],[-37.54,20.43],[-34.51,26.32],[-31.26,31.57],[-37.79,38.31],[-49.7,49.73],[-50.1,50.63],[-49.86,51.69],[-49.39,52.18],[-48.67,52.46],[-47.43,52.11],[-29.47,34.67],[-28.89,34.51],[-23.14,40.31],[-16.46,46.11],[-6.06,53.99],[0.15,59.16],[3.32,61.26],[5.38,62.21],[6.5,66.95],[7.34,67.76],[8.68,68.07],[9.96,67.57],[10.74,66.48],[10.87,65.54],[10.45,62.95],[10.65,62.47],[12.77,61.63],[15.5,60.04],[25.54,52.53],[32.01,46.91],[37.69,40.71],[38.32,40.87],[50.21,53.46],[51.26,53.76],[52.12,53.21],[52.35,52.4],[52.07,51.67],[39.75,38.59],[39.61,37.99],[46.06,28.44],[53.21,27.44],[56.83,26.66],[63.5,24.17],[68.25,21.7],[71.11,19.7],[73.42,17.42],[75.27,14.81],[76.98,10.85],[77.99,6.13],[78.22,0.67],[77.74,-5.36],[76.76,-11.13],[75.3,-16.31],[73.35,-21.14],[70.33,-26.81],[70.58,-27.24],[79.55,-33.62],[80.39,-34.82],[80.58,-36.3],[80.19,-37.46],[79.18,-38.52],[78.03,-38.96],[76.57,-38.85],[66.45,-31.85],[66.0,-31.75],[62.19,-35.32],[55.51,-38.96],[51.2,-42.05],[45.49,-48.49],[45.36,-48.99],[56.25,-58.1],[56.58,-58.8],[56.5,-59.66],[56.04,-60.29],[55.24,-60.62],[54.11,-60.28],[42.33,-50.68],[38.86,-51.22],[35.21,-51.0],[28.78,-49.88],[22.71,-48.2],[22.24,-48.36],[22.05,-48.83],[22.93,-54.6],[3.31,-57.67],[0.5,-40.63],[-0.02,-40.13],[-10.19,-41.56],[-18.31,-43.33],[-25.22,-45.45],[-32.77,-49.02],[-33.29,-52.27],[-32.85,-54.91],[-31.15,-57.68],[-27.27,-61.99],[-23.42,-65.69],[-18.8,-69.65],[4.96,-88.52],[12.35,-94.11],[18.0,-97.56],[23.6,-101.46],[24.17,-102.36],[24.08,-103.52],[23.39,-104.32],[22.25,-104.58],[21.57,-104.35],[16.05,-100.52],[11.48,-97.82],[7.13,-94.66],[-19.31,-73.81],[-27.21,-67.01],[-33.04,-60.99],[-35.57,-57.39],[-36.55,-55.02],[-36.79,-53.62],[-36.58,-49.57],[-36.85,-49.08],[-56.08,-50.81],[-56.97,-50.68],[-57.71,-50.13],[-58.11,-49.28],[-58.06,-48.36],[-57.58,-47.58],[-56.79,-47.11],[-39.87,-45.44],[-39.36,-45.02],[-39.43,-44.52],[-42.82,-39.74],[-44.45,-36.51],[-45.96,-31.47],[-46.81,-26.79],[-47.24,-26.58],[-55.91,-26.17],[-57.05,-25.57],[-57.82,-24.3],[-57.88,-23.29],[-57.56,-22.33],[-56.88,-21.57],[-55.97,-21.12]],[[22.55,-42.0],[21.64,-43.28],[22.01,-43.77],[31.0,-46.26],[37.77,-47.21],[39.57,-47.12],[41.15,-46.65],[43.56,-44.73],[47.35,-40.26],[49.62,-38.1],[53.42,-35.53],[59.39,-32.15],[63.03,-28.53],[63.26,-26.93],[63.87,-25.87],[64.82,-25.14],[66.52,-24.59],[69.5,-19.33],[71.78,-13.35],[72.95,-8.49],[73.88,-1.08],[73.91,4.16],[72.93,9.55],[72.07,11.75],[70.94,13.67],[68.44,16.39],[66.1,18.03],[63.25,19.59],[57.24,22.09],[52.53,23.24],[45.51,24.15],[44.7,23.88],[41.9,21.35],[36.25,15.6],[33.15,11.07],[29.97,5.0],[32.14,-10.4],[24.82,-11.41],[24.32,-11.87],[23.23,-17.49],[22.77,-23.16],[22.57,-37.84],[22.37,-38.87],[22.92,-40.82]],[[-33.83,-43.16],[-33.15,-43.34],[-27.0,-40.56],[-19.65,-38.31],[-12.86,-36.76],[-5.58,-35.55],[0.22,-34.87],[4.22,-34.7],[9.94,-35.24],[15.65,-36.6],[17.66,-36.3],[18.06,-35.96],[18.4,-20.74],[19.48,-12.85],[19.18,-12.32],[18.44,-12.29],[18.2,3.54],[26.33,7.9],[29.32,13.42],[32.72,18.38],[36.28,22.23],[40.65,26.27],[40.8,26.72],[35.76,34.38],[34.39,35.19],[34.18,36.5],[33.88,36.99],[29.8,41.78],[26.89,44.59],[22.29,48.48],[12.63,55.7],[10.46,56.97],[8.78,57.44],[7.89,57.44],[5.91,56.74],[4.59,55.95],[-2.83,49.91],[-13.2,42.06],[-20.74,35.42],[-24.9,31.02],[-28.45,26.26],[-31.43,21.08],[-35.05,13.35],[-37.89,6.33],[-39.05,2.56],[-39.98,-1.51],[-41.33,-11.05],[-41.71,-15.82],[-41.81,-22.0],[-41.19,-28.77],[-39.66,-34.47],[-37.45,-38.47]]]];
for(const[data,col,y]of[[WALK,'#bcb8ae',.247]])for(const[outer,...holes]of data){
 const V2=r=>r.map(([x,z])=>new T.Vector2(x,-z)),sh=new T.Shape(V2(outer));for(const h of holes)sh.holes.push(new T.Path(V2(h)));
 const m=new T.Mesh(new T.ShapeGeometry(sh),M(col));m.rotation.x=-Math.PI/2;m.position.y=y;m.receiveShadow=true;out.add(m);}
for(const[a,b]of[]){const dx=b[0]-a[0],dz=b[1]-a[1];box(out,'#e8e6de',(a[0]+b[0])/2,.255,(a[1]+b[1])/2,.14,.01,Math.hypot(dx,dz),Math.atan2(dx,dz));}
/* true when a point is on the walkway or within p metres of it */
const onWalk=(x,z,p=1.5)=>WALK.some(rs=>{let odd=false;for(const r of rs)for(let i=0,j=r.length-1;i<r.length;j=i++){const[a,b]=r[i],[c,d]=r[j];
 if(b>z!=d>z&&x<(c-a)*(z-b)/(d-b)+a)odd=!odd;
 const dx=c-a,dz=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(x-a-t*dx,z-b-t*dz)<p)return true;}return odd;});
/* spur into the courtyard between the two men's halls, and the red tin shed there */
{const x=-37.3,z=57.9,r=-2.11;at(x,z,r);
 for(const u of[-10.5,-5.25,0,5.25,10.5])for(const v of[-4,0,4])box(out,'#777b7e',u,1.6,v,.22,v?3.2:4.6,.22);
 for(const s of[-1,1]){box(out,'#d8201c',0,3.95,s*2.35,23,.18,4.9,0,s*.23);for(let u=-11;u<=11;u+=1.2)box(out,'#a81512',u,4.06,s*2.35,.14,.11,4.9,0,s*.23);}
 box(out,'#a81512',0,4.78,0,23.1,.2,.45);
 /* trees along the Hall 1 side and both ends; the Hall 2 side stays open for the walkway */
 for(let u=-9;u<=9;u+=6)tree(u+(rnd()-.5)*1.5,-6.5,.75+rnd()*.2);
 for(const u of[-13,13])for(const v of[-3,1])tree(u,v,.75);
 frame=null;solid(x,z,23,10,r);}
/* N309 and the lane to the north */
path(px2([[397,-80],[470,0],[580,130],[700,272],[850,440],[1000,620],[1400,1100]]),15,'#b9b6ae',.12);
path(px2([[-300,-40],[150,-30],[330,0],[540,70]]),9,'#6c6a66',.13);
/* sandy patches */
for(const[px,py,rx,rz]of[[305,500,11,17],[290,560,7,8]]){const[x,z]=P(px,py),m=new T.Mesh(new T.CircleGeometry(1,24),M('#b3a688'));m.rotation.x=-Math.PI/2;m.scale.set(rx,rz,1);m.position.set(x,.02,z);m.receiveShadow=true;out.add(m);}

/* boundary, matched to the road-side photo: brick pillars with cement caps and thin iron railings between them */
function wall(a,b){const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),r=-Math.atan2(dz,dx),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,RUST='#6e4438';
 const n=Math.max(1,Math.round(L/4.2)),at1=t=>[a[0]+dx*t,a[1]+dz*t];
 for(let i=0;i<=n;i++){const[px,pz]=at1(i/n);box(out,'#a9633f',px,1.15,pz,.66,2.3,.66,r);box(out,'#a7a498',px,2.42,pz,.9,.24,.9,r);box(out,'#8f8c80',px,2.59,pz,.7,.1,.7,r);}
 box(out,'#8a8478',x,.18,z,L,.36,.34,r);for(const y of[.55,1.8])box(out,RUST,x,y,z,L,.07,.07,r);
 const m=Math.round(L/.34);for(let i=1;i<m;i++){const[px,pz]=at1(i/m);box(out,RUST,px,1.22,pz,.055,1.75,.055,r);}
 solid(x,z,L,.8,r);}
/* solid wall along the back, from behind Men's Hall 1 round to the Women's Hall; railings elsewhere */
function solidWall(a,b){const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),r=-Math.atan2(dz,dx),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,n=Math.max(1,Math.round(L/4.2));
 box(out,'#d5d1c6',x,1.2,z,L,2.4,.36,r);box(out,'#b9b5a9',x,2.45,z,L+.2,.14,.52,r);for(let i=0;i<=n;i++)box(out,'#c6c2b6',a[0]+dx*i/n,1.3,a[1]+dz*i/n,.55,2.6,.55,r);solid(x,z,L,.8,r);}
 /* two stainless-steel gates, matched to the photo: two leaves rising to a centre peak, spear finials, a shiny middle band */
const steelShine=(()=>{const c=document.createElement('canvas');c.width=512;c.height=64;const g=c.getContext('2d'),gr=g.createLinearGradient(0,0,0,64);gr.addColorStop(0,'#c3c8c2');gr.addColorStop(.5,'#6f7f68');gr.addColorStop(1,'#aab09f');g.fillStyle=gr;g.fillRect(0,0,512,64);
  for(let i=0;i<70;i++){g.strokeStyle=['#dfe4dc','#4c6046','#8f9c80','#a88f7c'][i%4];g.lineWidth=2+i%5;const x=(i*53)%512,y=(i*29)%64;g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+20,y-22,x+35,y+24,x+58,y+((i%3)-1)*12);g.stroke();}
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return new T.MeshLambertMaterial({map:tex,side:T.DoubleSide});})();
const STEEL='#eef1ec';
  mats[STEEL]=new T.MeshLambertMaterial({color:STEEL,emissive:'#3a3f3c'});
  function steelGate(x0,x1){const w=x1-x0,mid=(x0+x1)/2,top=x=>2.75+1.5*Math.pow(1-Math.abs(x-mid)/(w/2),1.15);
   const n=16;for(let i=0;i<=n;i++){const x=x0+w*i/n,h=top(x),post=i==0||i==n;box(out,STEEL,x,h/2+.08,0,post?.13:.06,h-.16,post?.13:.06);
    if(post)put(out,'ball','#d5d8d3',x,h+.1,0,.22,.22,.22);else{box(out,STEEL,x,h+.25,0,.05,.5,.05);box(out,STEEL,x,h+.3,0,.22,.05,.05);put(out,'ball','#d5d8d3',x,h+.55,0,.09,.2,.09);put(out,'ball','#d5d8d3',x,h+.07,0,.12,.12,.12);}}
   for(let i=0;i<24;i++){const p=x0+w*i/24,q=x0+w*(i+1)/24,dy=top(q)-top(p);box(out,STEEL,(p+q)/2,(top(p)+top(q))/2,0,Math.hypot(q-p,dy)+.04,.11,.11,0,0,Math.atan2(dy,q-p));}
   for(const y of[.18,.4,.62,.84,1.06,1.28,1.45,2.3,2.68])box(out,STEEL,mid,y,0,w,y==1.45||y==2.3?.09:.055,.07);
   for(const u of[-.07,.07])box(out,STEEL,mid+u,2.12,0,.09,4.1,.11);
   for(const u of[-1,1]){const m=new T.Mesh(new T.PlaneGeometry(w/2-.2,.82),steelShine);m.position.set(mid+u*w/4,1.875,0);m.applyMatrix4(frame);out.add(m);}}
/* two side gates on the road boundary, where marked on the screenshot; same design as the main gates */
const SIDE_GATES={15:P(521,114),16:P(683,309)};
function sideGate(a,b,[gx,gz],apron=true){const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L,r=-Math.atan2(dz,dx),h=4.75;
 wall(a,[gx-ux*h,gz-uz*h]);wall([gx+ux*h,gz+uz*h],b);
 at(gx,gz,r);const CREAM='#e6e0cd',DARK='#c9c2ad';
 for(const x of[-4.55,4.55]){cyl(out,CREAM,x,2.4,0,.8,4.8);for(let i=0;i<10;i++){const q=i*.628;box(out,DARK,x+Math.sin(q)*.4,2.4,Math.cos(q)*.4,.07,4.3,.07,q);}box(out,CREAM,x,4.75,0,1.1,.25,1.1);box(out,'#8d5a48',x,.2,0,1,.4,1);}
 box(out,CREAM,0,5.15,0,10.4,.55,2);box(out,'#77736a',0,5.46,0,10.5,.08,2.1);
 {const leaves=[];for(const dir of[1,-1]){const g=new T.Group(),bar=(x,y,W,H)=>{const b=new T.Mesh(new T.BoxGeometry(W,H,.08),mats[STEEL]);b.position.set(x*dir,y,0);g.add(b);};
for(let i=0;i<=8;i++){const h=2.6+i*.18;bar(i*.5,h/2,i%8?.06:.12,h);}for(const y of[.2,.7,1.4,2.3])bar(2,y,4,.09);
g.position.set(-4.05*dir,0,0).applyMatrix4(frame);g.userData={r,dir};g.rotation.y=r;out.add(g);leaves.push(g);}
autoGates.push({x:gx,z:gz,ux,uz,half:4.1,open:0,leaves});}
frame=null;for(const u of[-4.55,4.55])solid(gx+ux*u,gz+uz*u,1,1,r);
 let nx=-uz,nz=ux;if(!inside(gx+nx*3,gz+nz*3)){nx=-nx;nz=-nz;}
 if(apron)path([[gx-nx*3,gz-nz*3],[gx+nx*7,gz+nz*7]],6,'#c4bcae',.21);lines.push([gx-ux*5,gz-uz*5,gx+ux*5,gz+uz*5,3]);}
for(let i=0;i<edge.length-1;i++){if(SIDE_GATES[i])sideGate(edge[i],edge[i+1],SIDE_GATES[i]);else(i>=4&&i<14?solidWall:wall)(edge[i],edge[i+1]);}

/* gate facing the road */
function sign(text,w,h,x,y,z,ry,bg='#0f6b45',fg='#fff'){const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';let s=c.height*.62;do{g.font=`bold ${s--}px sans-serif`}while(g.measureText(text).width>980);g.fillText(text,512,c.height/2);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t}));m.position.set(x,y,z);m.rotation.y=ry;if(frame)m.applyMatrix4(frame);out.add(m);}
/* signboard with the college's wording */
function board(w,h,x,y,z,type){const W=2048,H=Math.round(W*h/w),c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),img=document.getElementById('logo');
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
 const text=(s,fx,fy,size,max,al='center',col='#fff')=>{let p=Math.round(H*size);do{g.font=`bold ${p--}px sans-serif`}while(g.measureText(s).width>W*max);g.fillStyle=col;g.textAlign=al;g.textBaseline='middle';g.fillText(s,W*fx,H*fy);};
 const disc=(px,py,r,col)=>{g.fillStyle=col;g.beginPath();g.arc(px,py,r,0,7);g.fill();};
 const seal=(fx,fy,r)=>{disc(W*fx,H*fy,H*r,'#fff');disc(W*fx,H*fy,H*r*.82,'#c8202f');disc(W*fx,H*fy,H*r*.45,'#f4c430');disc(W*fx,H*fy,H*r*.3,'#0b6b3a');};
 const logo=(fx,fy,r)=>{const X=W*fx,Y=H*fy,R=H*r;disc(X,Y,R,'#fff');if(img.complete&&img.naturalWidth){g.save();g.beginPath();g.arc(X,Y,R,0,7);g.clip();g.drawImage(img,X-R,Y-R,R*2,R*2);g.restore();}};
 const draw=()=>{g.clearRect(0,0,W,H);
  if(type=='roof'){g.fillStyle='#0f8f3f';g.fillRect(0,0,W,H);g.strokeStyle='#dfeee2';g.lineWidth=8;g.strokeRect(6,6,W-12,H-12);
   seal(.043,.17,.12);logo(.962,.28,.14);text('গণপ্রজাতন্ত্রী বাংলাদেশ সরকার',.5,.16,.17,.4);text('ময়মনসিংহ ইঞ্জিনিয়ারিং কলেজ',.5,.49,.47,.96);
   text('ওয়েব সাইট : www.mec.ac.bd',.02,.82,.11,.27,'left');text('স্থাপিত : ২০০৭ খ্রি:',.5,.82,.12,.2);text('ই-মেইল : mec.ac.bd@gmail.com ; info@mec.ac.bd',.98,.88,.1,.31,'right');}
  else if(type=='gate'){g.fillStyle='#14604a';g.fillRect(0,0,W,H);
   logo(.082,.45,.21);text('গণপ্রজাতন্ত্রী বাংলাদেশ সরকার',.51,.13,.11,.5);text('ময়মনসিংহ ইঞ্জিনিয়ারিং কলেজ',.565,.45,.34,.84);text('স্থাপিত : ২০০৭ খ্রি.',.52,.71,.13,.4);
   text('ওয়েব সাইট : www.mec.ac.bd',.14,.9,.1,.34,'left');text('ই-মেইল : mec.ac.bd@gmail.com',.92,.9,.1,.36,'right');}
  else{g.fillStyle='#0f7a38';g.fillRect(0,0,W,H);seal(.09,.11,.075);logo(.91,.11,.075);
   text('গণপ্রজাতন্ত্রী বাংলাদেশ সরকার',.5,.07,.075,.6);text('ময়মনসিংহ ইঞ্জিনিয়ারিং কলেজ',.5,.21,.14,.94);text('স্থাপিত : ২০০৭ খ্রি:',.5,.33,.065,.5);
   g.fillStyle='#f4f6f1';g.fillRect(W*.025,H*.38,W*.95,H*.5);
   const L=(s,fy,col='#16211b')=>text(s,.04,fy,.047,.92,'left',col);
   L('ভিশন :',.42,'#b3202a');L('যুগোপযোগী কারিগরি ও প্রযুক্তি শিক্ষা, প্রশিক্ষণ, দক্ষ মানব সম্পদ উন্নয়ন, কর্মসংস্থান,',.48);L('জীবন যাত্রার মানোন্নয়নে শিল্পের বিকাশ, জাতীয় অর্থনৈতিক উন্নয়ন এবং স্মার্ট বাংলাদেশ',.54);L('গঠনে ভূমিকা পালন।',.6);
   L('মিশন :',.67,'#b3202a');L('মানসম্পন্ন বি.এসসি. ইন ইঞ্জিনিয়ারিং শিক্ষা নিশ্চিত করণের লক্ষ্যে প্রয়োজনীয় নীতি ও',.74);L('কর্মসূচি বাস্তবায়ন।',.8);
   text('ওয়েব সাইট : www.mec.ac.bd',.03,.94,.055,.44,'left');text('ই-মেইল : mec.ac.bd@gmail.com',.97,.94,.055,.46,'right');}
  t.needsUpdate=true;};
 draw();if(!(img.complete&&img.naturalWidth))img.addEventListener('load',draw);
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t}));m.position.set(x,y,z);if(frame)m.applyMatrix4(frame);out.add(m);}
/* main gate: local +z faces the road */
{const a=edge[0],b=edge[edge.length-1],r=-Math.atan2(b[1]-a[1],b[0]-a[0]),gx=(a[0]+b[0])/2,gz=(a[1]+b[1])/2;at(gx,gz,r);
 const CREAM='#e6e0cd',DARK='#c9c2ad',IRON='#70767a';
 const column=(x,z=0)=>{cyl(out,CREAM,x,2.4,z,.8,4.8);for(let i=0;i<10;i++){const q=i*.628;box(out,DARK,x+Math.sin(q)*.4,2.4,z+Math.cos(q)*.4,.07,4.3,.07,q);}box(out,CREAM,x,4.75,z,1.1,.25,1.1);box(out,'#8d5a48',x,.2,z,1,.4,1);};
 for(const[x,z]of[[-5,1],[-5,-1],[4.9,1],[4.9,-1]])column(x,z);
 box(out,CREAM,0,5.1,0,11.4,.5,3.2);box(out,'#77736a',0,5.38,0,11.5,.08,3.3);for(const x of[-2.5,0,2.5])put(out,'ball','#fff1b8',x,4.72,0,.22,.28,.22);
 for(let i=0;i<170;i++){const x=-6+rnd()*8;put(out,'ball',['#d9327a','#3f7d34','#3f7d34','#c0266a'][rnd()*4|0],x,5.5+rnd()*1.1,(rnd()-.5)*3,.6,.45,.6);}
 /* guard booth, walkway, gong and name board */
 column(7.5,1);column(7.5,-1);box(out,CREAM,10.4,1.9,0,5.8,3.8,2.6);box(out,'#1d2226',10.4,1.9,-1.33,2,1,.08);for(const x of[9.9,10.4,10.9])box(out,'#c9c2ad',x,1.9,-1.38,.05,1,.04);
 box(out,CREAM,9.1,4.05,0,9,.45,3.4);cyl(out,'#3a3a3a',8,3.35,-1.5,.05,1);box(out,'#c8a04a',8,2.7,-1.5,.55,.55,.07,0,.78);
 for(const[z,ry]of[[-1.2,Math.PI],[1.2,0]])sign('ময়মনসিংহ ইঞ্জিনিয়ারিং কলেজ',8.4,1.3,9.4,5,z,ry,'#6fa6ad','#ffffff');
 /* iron fence on brick pillars */
 for(let x=-13.4;x<=-5.6;x+=.35)box(out,'#2e3234',x,1.5,0,.07,2.6,.07);for(const y of[.5,2.5])box(out,'#2e3234',-9.5,y,0,8,.08,.08);for(const x of[-13.4,-9.4])box(out,'#8d5a48',x,1.6,0,.7,3.2,.7);
 {const leaves=[];for(const dir of[1,-1]){const g=new T.Group(),bar=(x,y,W,H)=>{const b=new T.Mesh(new T.BoxGeometry(W,H,.08),mats[STEEL]);b.position.set(x*dir,y,0);g.add(b);};
 for(let i=0;i<=10;i++){const u=i/10,h=2.6+1.5*u*u;bar(4.4*u,h/2+.1,i%10?.06:.12,h);}for(const y of[.25,.65,1.05,1.45,2.35])bar(2.2,y,4.4,.08);bar(2.2,1.9,4.3,.75);
 g.position.set(-4.5*dir,0,0).applyMatrix4(frame);g.userData={r,dir};g.rotation.y=r;out.add(g);leaves.push(g);}
 autoGates.push({x:gx,z:gz,ux:Math.cos(r),uz:-Math.sin(r),half:4.6,open:0,leaves});}
 /* pine just inside, right of the booth */
 cyl(out,'#5a4030',6,4.5,-4,.4,9);for(let i=0;i<8;i++)put(out,'leaf','#245c2e',6,3+i*1.05,-4,4.6-i*.45,1.4,4.6-i*.45,i*.6);
 frame=null;
 const ex=Math.cos(r),ez=-Math.sin(r),nx=Math.sin(r),nz=Math.cos(r);
 lines.push([gx-ex*13,gz-ez*13,gx+ex*13,gz+ez*13,4],[gx,gz,gx+nx*55,gz+nz*55,10],[gx,gz,gx-nx*14,gz-nz*14,5]);
 for(const[u,w]of[[-9.4,8.8],[10.4,5.8]])solid(gx+ex*u,gz+ez*u,w,1,r);Object.assign(gate,{x:gx,z:gz,ex,ez,nx,nz});}

{const[x,z]=P(668,500),d=96*.22,w=130*.22;at(x,z,131*Math.PI/180);const f=d/2,H=4*FH;
 for(const u of[-12.9,-8.9,-2.6,9.4,13.3])box(out,'#a8432f',u,(H-.6)/2,f+.4,2.3,H-.6,.8);
 box(out,'#2a2f33',2.2,(H-.8)/2,f+.08,7.2,H-.8,.15);for(let y=FH;y<H-2;y+=FH)box(out,'#e6e0c6',2.2,y,f+.25,7.2,.7,.3);
 box(out,'#a8432f',2.9,(4.4+3*FH)/2,f+1,2.7,3*FH-4.4,1.6);box(out,'#c9ced0',2.2,11.2,f+.9,7.2,.1,.08);box(out,'#c9ced0',2.2,10.75,f+.9,7.2,.08,.08);for(const u of[1.5,5.6])box(out,'#e6e0c6',u,11.6,f+.6,.45,3.4,.45);
 box(out,'#e2dcc2',1,3.8,f+3,10,1.3,6);box(out,'#7d4a3c',1,4.55,f+3,10.4,.2,6.4);for(const u of[-3,5])cyl(out,'#f2f0e8',u,1.6,f+5.3,.85,3.2);
 box(out,TRIM,0,H+.1,f+.3,w+1,.9,1);
 board(9.6,1.35,.6,H+.1,f+.86,'roof');
 frame=null;}
/* the bird tree sculpture: painted concrete branches with birds, matched to the photo */
function birdTree(bx,bz){const k=1/250,X=px=>bx+(px-590)*k,Y=py=>.8+(880-py)*k,WOOD='#6f8078',DK='#4d5a58',GRN='#4f9e5a',RED='#d2303a';
 cyl(out,WOOD,bx,(.5+Y(290))/2,bz,.3,Y(290)-.5);for(const u of[-.08,.06])box(out,DK,bx+u,Y(585),bz+.145,.025,Y(290)-.55,.02);
 const limb=(a,b,c,d)=>{const x0=X(a),y0=Y(b),x1=X(c),y1=Y(d),dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy),rz=Math.atan2(-dx,dy);put(out,'cyl',WOOD,(x0+x1)/2,(y0+y1)/2,bz,.17,L,.17,0,0,rz);put(out,'cyl',DK,x1,y1,bz,.19,.04,.19,0,0,rz);
  for(const t of[.35,.6,.82]){box(out,GRN,x0+dx*t,y0+dy*t,bz+.087,.16,.03,.01,0,0,Math.atan2(dy,dx)+.5);put(out,'ball',RED,x0+dx*(t+.08),y0+dy*(t+.08),bz+.09,.07,.07,.03);}};
 limb(560,335,210,240);limb(595,420,905,175);limb(605,570,1015,395);limb(545,600,345,475);limb(620,525,735,475);limb(575,740,295,755);
 /* small perching birds: s = 1 faces right, -1 faces left */
 for(const[px,py,s,col]of[[355,640,1,'#56585c'],[485,645,1,'#8b8d8e'],[470,490,1,'#6e6a66'],[390,438,-1,'#a9a49c'],[865,350,-1,'#a39c90'],[710,430,1,'#9a968d'],[648,452,-1,'#cfccc4']]){const x=X(px),y=Y(py);
  put(out,'ball',col,x,y,bz,.4,.25,.2,0,0,s*.25);put(out,'ball',col,x+s*.17,y+.13,bz,.15,.15,.14);box(out,'#3b3b3b',x+s*.27,y+.12,bz,.09,.035,.035);box(out,col,x-s*.23,y-.05,bz,.2,.05,.1,0,0,s*.3);
  for(const v of[-.04,.04])box(out,'#d8d2c4',x+v,y-.16,bz,.025,.16,.025);}
 /* dark eagle with raised wings, and the tall white egret */
 {const x=X(400),y=Y(190),C='#5a2e46';put(out,'ball',C,x,y,bz,.55,.3,.26,0,0,.35);box(out,C,x-.26,y+.3,bz,.2,.55,.06,0,0,.75);box(out,C,x+.22,y+.3,bz,.14,.45,.06,0,0,-.6);
  box(out,'#cfc6bb',x+.24,y+.2,bz,.08,.34,.08,0,0,-.35);put(out,'ball','#cfc6bb',x+.3,y+.39,bz,.15,.13,.12);box(out,'#c9a23a',x+.4,y+.37,bz,.1,.04,.04);for(const u of[-.06,.14])box(out,'#d8d2c4',x+u,y-.2,bz,.035,.22,.035);}
 {const x=X(725),y=Y(195),C='#f3f2ec';put(out,'ball',C,x,y,bz,.45,.28,.22,0,0,-.55);box(out,C,x-.16,y+.25,bz,.08,.34,.08,0,0,.45);box(out,C,x-.2,y+.54,bz,.07,.3,.07,0,0,-.1);put(out,'ball',C,x-.22,y+.71,bz,.15,.11,.1);box(out,'#d9a128',x-.34,y+.69,bz,.17,.035,.035,0,0,.25);
  for(const u of[-.03,.09])box(out,'#c9b84a',x+u,y-.27,bz,.03,.34,.03);}
}
/* garden with a red and green kerb, between the walkway and the road wall */
{const[x0,z0]=P(668,500),a=131*Math.PI/180;at(x0,z0,a);
 const loop=[[16,23.4],[25.5,23.4],[27,24.6],[27,28],[15,28],[14,26],[14.4,24.2],[16,23.4]];
 for(let i=0;i<loop.length-1;i++){const[p,q]=loop[i],[r,t]=loop[i+1],dx=r-p,dz=t-q,L=Math.hypot(dx,dz),ry=Math.atan2(dx,dz);box(out,'#1f6b45',(p+r)/2,.3,(q+t)/2,.35,.6,L+.25,ry);box(out,'#9a3b34',(p+r)/2,.68,(q+t)/2,.45,.18,L+.3,ry);}
 box(out,'#3f7a30',21.6,.3,25.8,13.6,.4,4);
 for(let i=0;i<55;i++){const col=['#2f6b2c','#4a8c35','#8a2f3c','#c9a23a','#e08a6a','#3d7f33'][rnd()*6|0],u=15+rnd()*13,y=.7+rnd()*.7,v=24+rnd()*3.6,h=.9+rnd()*.7;
  if(Math.abs(u-23)<2.8)put(out,'ball',col,u,.55,v,.35,.35,.35);else put(out,'ball',col,u,y,v,.8,h,.8);}
 palm(17.5,26.2,.7);birdTree(23,26);
 frame=null;solid(x0+21.5*Math.cos(a)+25.8*Math.sin(a),z0-21.5*Math.sin(a)+25.8*Math.cos(a),15,5,a);}

/* lawn garden and flag directly in front of the porch, between it and the main gate (spot marked on a screenshot) */
{const[x0,z0]=P(668,500),a=131*Math.PI/180;at(x0,z0,a);
 const X0=-1.3,X1=2.8,Z0=19.1,Z1=28.5,cx=(X0+X1)/2,cz=(Z0+Z1)/2,w=X1-X0,d=Z1-Z0;
 for(const[u,v,sx,sz]of[[cx,Z0,w+.3,.3],[cx,Z1,w+.3,.3],[X0,cz,.3,d],[X1,cz,.3,d]]){box(out,'#1f6b45',u,.36,v,sx,.72,sz);box(out,'#b03a34',u,.8,v,sx+.1,.16,sz+.1);}
 box(out,'#4a8f34',cx,.34,cz,w,.4,d);
 /* flag on a stepped stand at the porch end */
 for(let i=0;i<3;i++)box(out,i%2?'#e8e6de':'#3f8f5f',cx,.64+i*.22,21,2.4-i*.55,.22,2.4-i*.55);
 cyl(out,'#c8ccd0',cx,6.3,21,.16,11);
 /* clipped hedge square, palm, crotons and small shrubs */
 for(const[sw,sd]of[[2.8,3.6],[1.4,2]]){for(const v of[-sd/2,sd/2])box(out,'#2c5f27',cx,.66,25.4+v,sw,.22,.18);for(const u of[-sw/2,sw/2])box(out,'#2c5f27',cx+u,.66,25.4,.18,.22,sd);}
 palm(cx,25.4,.5);
 for(let i=0;i<26;i++){const u=i%2?X0+.45:X1-.45,v=Z0+.5+(i>>1)*.68,h=.4+rnd()*.5;put(out,'ball',['#d8b52e','#8a2f3c','#e0763a','#3d7f33','#4a8c35','#c0392f'][rnd()*6|0],u,.6+h*.5,v,.5,h,.5);}
 for(const u of[-.7,0,.7])put(out,'ball','#2f6b2c',cx+u,.95,27.7,.8,.8,.8);
 frame=null;const W=(u,v)=>[x0+u*Math.cos(a)+v*Math.sin(a),z0-u*Math.sin(a)+v*Math.cos(a)];
 {const[p,q]=W(cx,cz);solid(p,q,w,d,a);}lines.push([...W(cx,Z0),...W(cx,Z1),3.5]);}

/* paved forecourt of the Admin building: no lawn between the building and the walkway */
{const[x0,z0]=P(668,500),a=131*Math.PI/180,f=96*.11;at(x0,z0,a);
 const sh=new T.Shape([[-15.5,f],[15.5,f],[17,23.2],[-16.5,23.2]].map(([x,z])=>new T.Vector2(x,-z)));
 const m=new T.Mesh(new T.ShapeGeometry(sh),M('#c4bcae'));m.rotation.x=-Math.PI/2;m.position.y=.235;m.receiveShadow=true;m.applyMatrix4(frame);out.add(m);
 /* porch name board, steps, grill gate and the pine beside the porch */
 sign('প্রশাসনিক ভবন  ·  Administrative Building',9,1.1,1,3.8,f+6.06,0,'#f8f8f4','#1b1d20');
 for(let i=0;i<4;i++)box(out,'#d9d3c4',1,.33+i*.2,f+1.9-i*.45,5,.2,.5);
 for(let u=-1.2;u<=3.3;u+=.35)box(out,'#2b2f31',u,2.6,f+.3,.07,3,.07);for(const y of[1.3,2.6,4])box(out,'#2b2f31',1,y,f+.3,4.6,.08,.08);
 box(out,'#8e4b40',7.6,.55,f+6.6,1.3,.7,1.3);cyl(out,'#5a4030',7.6,2.6,f+6.6,.22,4.4);for(let i=0;i<6;i++)put(out,'leaf','#2f7a36',7.6,1.7+i*.65,f+6.6,3-i*.4,.5,3-i*.4,i*.6);
 frame=null;const W=(x,z)=>[x0+x*Math.cos(a)+z*Math.sin(a),z0-x*Math.sin(a)+z*Math.cos(a)];
 for(const z of[14,19.5])lines.push([...W(-15,z),...W(15,z),4.5]);}
/* Central Mosque (position from the drone view; facade details assumed) and its walkway */
await ldStep(30,'Constructing halls & mosque');
{const[x,z]=P(664,880),a=205*Math.PI/180;at(x,z,a);const W=17,D=15,f=D/2,TIN='#c9ced0',RED='#a9503c';
 box(out,'#b9b2a2',0,.25,0,W+1.6,.5,D+1.6);box(out,'#f1efe6',0,3,0,W,5,D);
 /* two-slope tin roof with rusty-red sheets */
 for(const s of[-1,1]){box(out,TIN,s*4.55,6.55,0,9.8,.25,D+1.2,0,0,-s*.24);for(let v=-6;v<=6;v+=3)box(out,RED,s*4.55,6.7,v,9.82,.12,1.3,0,0,-s*.24);}
 box(out,'#8e979a',0,7.75,0,.6,.25,D+1.4);for(const v of[-f,f]){box(out,'#f1efe6',0,6,v,11,1,.2);box(out,'#f1efe6',0,6.8,v,5,.7,.2);}
 /* arched openings, green trim */
 const arch=(u,y,w,h,d,ry)=>{box(out,'#24383a',u,y,d,w,h,.12,ry);put(out,'ball','#24383a',u,y+h/2,d,w,w,.14,ry);};
 for(const u of[-5.6,-2.8,0,2.8,5.6])arch(u,2.1,1.6,2.6,f+.04,0);
 for(const s of[-1,1])for(const v of[-4.5,0,4.5])arch(s*(W/2+.04),2.6,.12,2,v,0);
 box(out,'#1f7a4a',0,5.4,0,W+.3,.3,D+.3);
 sign('কেন্দ্রীয় মসজিদ · MEC',8,.9,0,4.6,f+.12,0);
 frame=null;solid(x,z,W+1,D+1,a);}
/* Women's Hall, matched to the photo taken from the library: two brick wings and a recessed stair core */
{const[x,z]=P(298,196),a=25*Math.PI/180;at(x,z,a);const H=17,BR='#a84a36',GR='#c3c8cd',CORAL='#c9503f',GL='#242c31',CAP='#d4d8dc';
 const roof=(cx,cz,w,d)=>{box(out,CAP,cx,H+.45,cz,w+1,.9,d+1);box(out,'#8f9496',cx,H+.93,cz,w-.4,.1,d-.4);};
 const tank=(u,v)=>{cyl(out,'#16181a',u,H+2,v,1.6,2);cyl(out,'#2a2d30',u,H+3.05,v,1,.25);};
 const floors=fn=>{for(let k=0;k<5;k++)fn(k*3.4,k);};
 /* front wing */
 box(out,BR,0,H/2,0,26,H,15);roof(0,0,26,15);
 /* balcony strip at the left edge of its blank end wall */
 box(out,GL,-13.02,H/2,-5,.1,H,4.4);box(out,CORAL,-13.2,H/2,-7.25,.5,H,.6);
 floors(y=>{box(out,GR,-13.35,y+.55,-5,.7,1.1,4.4);for(const v of[-6.3,-5,-3.7])box(out,'#eef0f1',-13.75,y+1.15,v,.12,.9,.7);box(out,'#eef0f1',-13.75,y+1.65,-5,.16,.14,4.4);box(out,GR,-13.25,y+3.25,-5,.5,.3,4.4);});
 /* long side: grey window bays between brick piers */
 for(const u of[-9.6,-3.2,3.2,9.6]){box(out,GR,u,H/2,7.55,2.9,H,.12);floors(y=>{box(out,GL,u,y+2,7.65,2.3,1.7,.08);box(out,GR,u,y+2,7.72,.16,1.7,.08);box(out,CAP,u,y+.75,7.9,3.1,.18,.8);});box(out,CAP,u,H/2,7.85,.2,H,.55);}
 /* entrance canopy */
 box(out,GR,3,3.9,11,9,.5,7);for(const u of[-1.2,7.2])box(out,GR,u,2,14.2,.5,4,.5);for(const v of[14.4])box(out,CAP,3,4.35,v,9,.5,.3);for(const u of[-1.4,7.4])box(out,CAP,u,4.35,11,.3,.5,7);
 box(out,GL,3,1.6,7.7,4,3.2,.1);
 /* back wing */
 box(out,BR,-1.5,H/2,-17,23,H,11);roof(-1.5,-17,23,11);
 box(out,GR,-13.03,H/2,-17.5,.1,H,2.6);floors(y=>box(out,GL,-13.1,y+2.2,-17.5,.1,1.7,2.2));
 box(out,GR,-6,H/2,-11.45,8,H,.12);floors(y=>{for(const u of[-8.6,-7.4,-5,-3.8])box(out,GL,u,y+2.4,-11.36,.8,.8,.08);});
 cyl(out,'#e3e6e8',-4.4,H/2,-11.2,.18,H);
 /* recessed core with open landings, and the stair head above the roof */
 box(out,GR,2,H/2,-9.5,13,H,4);box(out,CORAL,-4.4,H/2,-7.6,.5,H,.3);box(out,CORAL,-1,H/2,-7.45,.5,H,.2);
 floors(y=>{box(out,GL,-2.7,y+1.9,-7.48,2.2,2.4,.06);box(out,CAP,-2.7,y+.8,-7.35,2.6,.2,.4);box(out,GL,-4.52,y+2,-9.5,.08,1.4,1.4);});
 box(out,GR,0,H+2.3,-9.5,8,4.6,5);box(out,BR,-4.05,H+2.3,-9.5,.1,4.6,1.8);box(out,CORAL,-4.08,H+2.3,-8.3,.1,4.6,.35);box(out,CAP,0,H+4.9,-9.5,9,.8,6);
  /* rear face, from the drone view */
 for(const[u,w]of[[7.8,2.2],[1,2.2],[-6.4,2],[-9.8,2.6]]){box(out,'#d9dcde',u,H/2,-22.55,w,H,.1);floors(y=>{box(out,GL,u,y+2.1,-22.64,w*.7,1.5,.08);box(out,CAP,u,y+1.15,-22.8,w+.2,.16,.55);});}
 box(out,GR,5,1.9,-24.7,8,3.8,4.4);box(out,CAP,5,3.95,-24.7,8.6,.3,5);box(out,'#4f7d3a',5,4.14,-24.7,6,.08,3);for(const u of[2.6,5,7.4])box(out,GL,u,1.9,-26.95,1.4,1.4,.08);
 for(const[u,v]of[[-9,-3],[-6.6,-3],[3,-3],[5.4,-3],[8,-3],[11,3],[-9,-20],[-6.6,-20]])tank(u,v);
 frame=null;const W=(u,v)=>[x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a)];
 for(const[u,v,w,d]of[[0,0,27,16],[-1.5,-17,24,12],[2,-9.5,13,4]]){const[p,q]=W(u,v);solid(p,q,w,d,a);}}
/* Men's Hall 1, from the courtyard photos: two veranda wings, a brick stair tower, a front brick wing and a two-storey annex */
{const[x,z]=P(392,932),a=205*Math.PI/180;at(x,z,a);const H=17,BR='#a84a36',WH='#e4e2da',RED='#8e2f36',DARK='#2a3034',CAP='#d9d8d2';
 {const m=new T.MeshLambertMaterial({color:DARK,emissive:'#ffc878',emissiveIntensity:0});facadeMats.push(m);mats['lit']=m;}
 const roof=(cx,cz,w,d,h=H)=>{box(out,CAP,cx,h+.45,cz,w+.9,.9,d+.9);box(out,'#8f8e89',cx,h+.93,cz,w-.4,.1,d-.4);};
 const tanks=(u,v)=>{for(const i of[0,1.8,3.6])cyl(out,'#16181a',u+i,H+2,v,1.5,2);};
 /* open verandas on a face: (cu,cv) is the face centre, ry turns it outwards */
 const veranda=(cu,cv,len,ry)=>{const c=Math.cos(ry),sn=Math.sin(ry),pt=(t,o)=>[cu+t*c+o*sn,cv-t*sn+o*c],put1=(col,t,o,y,w,h,d)=>{const[p,q]=pt(t,o);box(out,col,p,y,q,w,h,d,ry);},n=Math.round(len/2.7),step=len/n;
  put1('#cfcbbd',0,.04,H/2,len,H,.08);
  for(let k=0;k<5;k++){const y=k*3.4;for(let i=0;i<n;i++){const t=-len/2+(i+.5)*step;put1((i*3+k*5)%7<3?'lit':DARK,t,.1,y+2.1,step*.62,2,.06);}put1(WH,0,.7,y+.12,len,.24,1.4);put1(WH,0,1.34,y+.75,len,1,.14);put1(CAP,0,1.36,y+1.32,len,.1,.2);}
  for(let i=0;i<=n;i++)put1(RED,-len/2+i*step,1.45,H/2,.42,H,.42);};
 /* back wing with its brick end */
 box(out,BR,-16,H/2,-4,24,H,9);roof(-16,-4,24,9);veranda(-16,.5,24,0);
 box(out,BR,-30.5,H/2,-3.2,5,H,11.4);roof(-30.5,-3.2,5,11.4);
 for(let k=0;k<5;k++)for(const u of[-31.5,-29.6])box(out,'lit',u,k*3.4+2.2,2.55,.8,.8,.08);
 /* side wing, from the corner towards the courtyard */
 box(out,BR,1,H/2,3.5,10,H,24);roof(1,3.5,10,24);veranda(-4,7.5,14,-Math.PI/2);
 box(out,WH,0,H+2.8,-3.5,7,3.8,6);box(out,CAP,0,H+4.9,-3.5,8,.6,7);tanks(-22,-4);tanks(-13,-4);tanks(.2,7);
 /* tall stair tower with its column of large windows */
 const T0=H+4;box(out,BR,.5,T0/2,19,9,T0,7);box(out,CAP,.5,T0+.4,19,10,.8,8);
 box(out,WH,2.8,T0/2,22.55,3.4,T0,.12);for(let y=1.9;y<T0-1;y+=3.4){box(out,'lit',2.8,y,22.65,2.5,2.2,.08);box(out,WH,2.8,y,22.72,.14,2.2,.06);}
 /* front wing: brick piers alternating with windows */
 box(out,WH,14.5,H/2,14,19,H,9);roof(14.5,14,19,9);
 for(const u of[7.3,14.3,21.6])box(out,BR,u,H/2,18.65,3.8,H,.5);
 for(const u of[10.8,18])for(let k=0;k<5;k++){const y=k*3.4;for(const d of[-.75,.75])box(out,'lit',u+d,y+2,18.55,1.1,1.7,.08);box(out,CAP,u,y+.8,18.8,3.3,.18,.7);}
 /* rear faces: window rows seen from outside the campus */
 faceWin(-16,-8.5,23,Math.PI,5,WH,'lit');faceWin(6,.5,17,Math.PI/2,5,WH,'lit');faceWin(15,9.5,17,Math.PI,5,WH,'lit');
 /* two-storey annex on columns */
 box(out,WH,-9,5.2,8.5,10,3.8,13);box(out,CAP,-9,7.4,8.5,11.6,.7,14.6);box(out,CAP,-9,3.45,8.5,11,.35,14);
 for(const v of[4,8.5,13]){box(out,BR,-14.04,5.3,v,.1,2.6,2.8);box(out,DARK,-14.1,5.3,v,.08,1.6,1);}
 for(const u of[-11.6,-6.4]){box(out,BR,u,5.3,15.04,3.4,2.6,.1);box(out,DARK,u,5.3,15.1,1,1.6,.08);}
 for(const u of[-13.4,-9,-4.6])for(const v of[2.6,8.5,14.4])box(out,WH,u,1.7,v,.55,3.4,.55);
 box(out,BR,-9,1.7,4.5,9,3.4,3);box(out,'lit',-9,1.5,6.05,2,2.8,.08);
 frame=null;const W=(u,v)=>[x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a)];
 for(const[u,v,w,d]of[[-16,-4,24,11],[-30.5,-3.2,5,12],[1,3.5,11,25],[.5,19,10,8],[14.5,14,20,11],[-9,8.5,11,14]]){const[p,q]=W(u,v);solid(p,q,w,d,a);}}
/* department entrances: porch, sign, corner balconies and paved court */
function department(px,py,deg,name,court=true){const[x,z]=P(px,py);at(x,z,deg*Math.PI/180);
 box(out,'#b4bbbf',0,4,2.2,11,1.7,5);box(out,'#9b4a38',0,4.95,2.2,11.3,.2,5.3);for(const u of[-5,0,5])box(out,'#b4bbbf',u,1.6,4.3,.5,3.2,.5);
 box(out,'#2b2f31',-2.5,1.6,.1,3,3.2,.2);
 for(let f=2;f<6;f++){const y=f*FH-2;box(out,'#c2c7c9',-1.5,y,1,4.6,.3,2.8);box(out,'#aeb4b6',-1.5,y+.65,2.3,4.6,1,.2);box(out,'#565c60',-1.5,y+.65,2.42,3.6,.45,.05);box(out,'#d5d8da',-1.5,y+1.35,2.3,4.6,.1,.1);for(const u of[-3.7,.7])box(out,'#c2c7c9',u,y+1.7,2.2,.2,3,.2);}
 sign(name,7.6,.95,1.2,4,4.75,0,'#b8902f','#1c1503');
 if(court){box(out,'#97948c',1,.09,10.5,17,.05,11);for(const u of[-6,-1,4,8])box(out,'#dedcd4',u,.13,10.5,.1,.02,9);for(const v of[6,15])box(out,'#dedcd4',1,.13,v,15,.02,.1);}
 frame=null;}
/* CSE building, front matched to the three courtyard photos */
await ldStep(48,'Constructing academic buildings');
{const[x,z]=P(453,320),a=-9*Math.PI/180;at(x,z,a);const H=6*3.4,BR='#b4503a',GR='#c6ced3',LG='#d8dde0',SAL='#c8645a',CREAM='#e8dfc4',GL='#232a30',RIM='#a8544a',WOOD='#6b4432';
 /* a flat face: centre (cu,cv), ry turns it outwards; t runs along it, o sticks out */
 const face=(cu,cv,ry)=>(col,t,o,y,w,h,d)=>{const c=Math.cos(ry),sn=Math.sin(ry);box(out,col,cu+t*c+o*sn,y,cv-t*sn+o*c,w,h,d,ry);};
 const pane=(f,t,y,w,h,o=.08,n=0)=>{f(n%5==2?'lit':GL,t,o,y,w,h,.08);f(LG,t,o+.06,y,.09,h,.04);};
 const roof=(u0,u1,v0,v1,h=H)=>{const cu=(u0+u1)/2,cv=(v0+v1)/2,w=u1-u0,d=v1-v0;box(out,LG,cu,h+.55,cv,w+.7,1.1,d+.7);box(out,RIM,cu,h+1.15,cv,w+.85,.14,d+.85);box(out,'#8f9194',cu,h+1.25,cv,w-.2,.06,d-.2);};
 /* brick face: framed windows on the top storey, piers and grey window bays below */
 const brick=(cu,cv,len,ry)=>{const f=face(cu,cv,ry),n=Math.max(2,Math.round(len/3.3)),step=len/n;
  for(let i=0;i<n;i++){const t=-len/2+(i+.5)*step,y5=17;f(LG,t,.08,y5+1.7,2.3,2.5,.14);pane(f,t,y5+1.7,1.85,2.05,.17,i);
   f(GR,t,.05,8.5,step-.1,17,.1);for(let k=0;k<5;k++){const y=k*3.4;pane(f,t,y+1.9,step*.68,1.6,.12,i+k*2);pane(f,t,y+3,step*.68,.45,.12);f(LG,t,.25,y+.95,step-.1,.16,.4);}}
  for(let i=0;i<=n;i++){const t=-len/2+i*step,red=i%2==0;f(red?BR:GR,t,red?.3:.22,red?8.6:8.5,red?.95:.45,red?17.2:17,red?.6:.45);}
  f(BR,0,.04,17.05,len,.5,.14);};
 /* left wing */
 for(const[u0,u1,v0,v1]of[[-32.5,-13.5,4,14],[-27.5,-13.5,-5,4],[-21,-13.5,-16,-5]]){box(out,BR,(u0+u1)/2,H/2,(v0+v1)/2,u1-u0,H,v1-v0);roof(u0,u1,v0,v1);}
 brick(-23,14,19,0);brick(-32.5,9,10,-Math.PI/2);brick(-30,4,5,Math.PI);brick(-27.5,-.5,9,-Math.PI/2);brick(-24.25,-5,6.5,Math.PI);brick(-21,-10.5,11,-Math.PI/2);brick(-13.5,9.5,9,Math.PI/2);{const f=face(-13.5,2.5,Math.PI/2);for(let k=2;k<6;k++)f(GR,0,.04,k*3.4+.2,5,.3,.1);}
 /* corner stack of open balconies: each one is a pointed, two-faced prow, as in the courtyard photo */
 const prism=(col,pts,y0,h)=>{const sh=new T.Shape();pts.forEach(([u,v],i)=>i?sh.lineTo(u,-v):sh.moveTo(u,-v));const m=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false}),M(col));m.rotation.x=-Math.PI/2;m.position.y=y0;m.applyMatrix4(frame);m.castShadow=m.receiveShadow=true;out.add(m);};
 {const A=[-13.45,5.2],B=[-10.1,4.1],C=[-8.8,.15],plan=(g=0)=>[[-13.5,0],[A[0],A[1]+g],[B[0]+g,B[1]+g],[C[0]+g,C[1]],[C[0]+g,0]],STEEL='#7d848a';
  box(out,GR,-11,H/2,-7,5,H,14);roof(-13.5,-8.5,-13,0);
  box(out,'#a39c8f',-11.2,12.3,.03,4.6,13.8,.06);box(out,'#958e82',-13.46,12.3,2.6,.06,13.8,5.2);box(out,GL,-13.42,12.3,1.5,.05,13.4,.8);
  box(out,CREAM,-13.35,12.4,5,.32,13.6,.32);box(out,CREAM,-8.85,12.4,.3,.34,13.6,.34);
  for(let k=0;k<4;k++){const y=5.6+k*3.4;prism(LG,plan(.14),y-.14,.14);prism('#b7b2a8',plan(-.05),y,.06);
   for(const[p,q]of[[A,B],[B,C]]){const dx=q[0]-p[0],dz=q[1]-p[1],L=Math.hypot(dx,dz),f=face((p[0]+q[0])/2,(p[1]+q[1])/2,Math.atan2(-dz,dx)),cw=L/3;
    f(GR,0,0,y+.47,L,.94,.18);f(GR,0,0,y+1.08,L,.07,.18);f(GR,0,0,y+1.73,L,.16,.22);
    for(let i=0;i<=3;i++)f(GR,-L/2+i*cw,0,y+1.3,.15,.75,.19);
    f(LG,0,-.02,y+1.39,cw-.12,.55,.12);
    for(const t of[-cw,cw])for(let j=0;j<3;j++)f(STEEL,t,0,y+1.24+j*.15,cw-.12,.035,.045);
    f(STEEL,0,.03,y+2.08,L+.06,.08,.08);for(let i=0;i<=3;i++)f(STEEL,-L/2+i*cw,.03,y+1.93,.05,.3,.05);}
   box(out,GR,B[0],y+.9,B[1],.2,1.8,.2,.2);}
  prism(GR,plan(.05),19.1,H-19.1);prism(LG,plan(.3),H,1.1);prism(RIM,plan(.4),H+1.1,.14);}
 box(out,GR,-9.5,H+2.6,-5,8,3.2,7);box(out,LG,-9.5,H+4.4,-5,9,.55,8);box(out,WOOD,-10,H+2.5,-1.45,1.3,2.2,.08);
 /* grey section with pilasters */
 box(out,GR,-3,H/2,-8,11,H,16);roof(-8.5,2.5,-16,0);
 {const f=face(-3,0,0);for(const t of[-5.2,-1.6])f(GR,t,.3,(6.1+H)/2,.55,H-6.1,.6);for(const t of[1.9,4.2])f(GR,t,.3,H/2,.55,H,.6);
  for(let k=0;k<6;k++){const y=k*3.4;for(const[t,w]of[[-3.4,2],[.2,2]]){if(k<2&&t<0)continue;if(k<2)continue;pane(f,t,y+1.7,w,1.9,.08,k+t|0);pane(f,t,y+3,w,.45);}for(const t of[2.9,3.6,4.9])pane(f,t,y+2.1,.35,.8);if(k>1)f(LG,-1.7,.12,y+.2,7.2,.16,.2);else{pane(f,3.2,y+1.7,1.5,1.9);pane(f,3.2,y+3,1.5,.45);}}}
 /* red sections either side of the long verandas */
 const red=(u0,u1,v)=>{const cu=(u0+u1)/2,w=u1-u0;box(out,SAL,cu,H/2,(v-16)/2,w,H,v+16);roof(u0,u1,-16,v);for(let k=1;k<6;k++)box(out,LG,cu,k*3.4,v+.05,w,.16,.08);};
 red(2.5,6,.8);red(19,23,1.2);
 /* verandas */
 box(out,CREAM,12.5,H/2,-8.2,13,H,15.6);roof(6,19,-16,2);
 for(let k=0;k<6;k++){const y=k*3.4;for(const u of[8.2,12.6,17]){box(out,WOOD,u,y+1.5,-.36,1.1,2.7,.08);box(out,k%2&&u>9?'lit':GL,u-1.6,y+2,-.36,1,1.3,.08);}
  box(out,GR,12.5,y+.12,.9,13.2,.3,2.8);box(out,GR,12.5,y+.7,2.25,13.2,.9,.16);for(let u=6.8;u<18.6;u+=1.15)box(out,'#596064',u,y+.85,2.34,.7,.35,.04);box(out,LG,12.5,y+1.35,2.25,13.3,.18,.24);}
 for(const u of[6.15,14.4,18.85])box(out,LG,u,H/2,2.15,.35,H,.35);
 /* right wing coming forward */
 box(out,BR,26,H/2,-9.6,6,H,22.8);roof(23,29,-21,1.8);brick(26,1.8,6,0);brick(29,-9.6,22.8,Math.PI/2);
 /* rear side, from the drone view: brick window grids at both ends, red panels and a grey-blue stair strip between */
 {const grid=(u0,u1,v)=>{const w=u1-u0,n=Math.max(2,Math.round(w/2.6)),step=w/n;box(out,BR,(u0+u1)/2,H/2,v-.08,w,H,.14);
   for(let i=0;i<n;i++){const u=u0+(i+.5)*step;for(let k=0;k<6;k++){const y=k*3.4;box(out,LG,u,y+2,v-.18,1.55,1.85,.08);box(out,(i+k*2)%5==2?'lit':GL,u,y+2,v-.24,1.25,1.55,.08);}}
   for(let i=0;i<=n;i++)box(out,BR,u0+i*step,H/2,v-.35,.55,H,.55);};
  grid(-21,-17,-16);grid(12,22.6,-16);grid(23,29,-21);
  for(const[u,w]of[[-13,8],[6.5,11]]){box(out,SAL,u,H/2,-17,w,H,2);roof(u-w/2,u+w/2,-18,-16);box(out,LG,u,H/2,-18.06,1.3,H,.1);for(let k=0;k<6;k++)box(out,GL,u,k*3.4+2,-18.14,.9,1.6,.08);}
  box(out,'#8fa6b8',-3,H/2,-16.1,11,H,.14);for(let k=0;k<6;k++){const y=k*3.4;for(const u of[-6.6,-3,.6])box(out,GL,u,y+2,-16.22,1.7,1.5,.08);box(out,LG,-3,y+.3,-16.4,11.2,.22,.7);}}
 /* roof tanks and antenna */
 for(const[u,v]of[[-1,-6],[1,-6],[3.6,-7],[5.4,-7],[21,-9],[26,-8]]){cyl(out,'#17191b',u,H+2.3,v,1.6,2);cyl(out,'#2b2e31',u,H+3.4,v,1,.25);}
 cyl(out,'#55595c',-26,H+5,0,.1,7.5);
 const house=frame.clone();frame=house.clone().multiply(new T.Matrix4().makeTranslation(-13.5,0,-2.5).multiply(new T.Matrix4().makeRotationY(Math.PI/2)));
 /* entrance porch: flat canopy on slim pillars, raised landing, painted steps, side wall on the right */
 {const x0=-13.5,x1=-2.5,cx=(x0+x1)/2,w=x1-x0,FY=.88;
  box(out,GR,cx,5.3,4.8,w,1.6,9.6);box(out,RIM,cx,6.14,4.85,w+.3,.12,9.8);box(out,'#9b978d',cx,6.22,4.8,w-.45,.06,9.2);
  box(out,GR,x0+.15,6.4,7.4,.25,.55,2.6);box(out,RIM,x0+.15,6.72,7.4,.35,.1,2.7);
  for(const v of[9.3,5.6,1])box(out,v>9?LG:CREAM,x0+.28,2.25,v,.46,4.5,.46);
  box(out,CREAM,x1-.22,2.25,4.7,.44,4.5,9.2);box(out,'#2f3438',x1-.22,.3,4.7,.48,.6,9.24);
  box(out,GL,x1-.46,2.6,4,.05,2,2.2);box(out,'#e8e6de',x1-.5,2.95,4,.04,.5,.7);
  for(const[v,c]of[[6.4,'#a8433c'],[7.3,'#8d8a92']]){box(out,c,x1-.47,2,v,.04,1.2,.7);box(out,'#e8e0cc',x1-.5,2.15,v,.03,.45,.4);}
  box(out,CREAM,cx,2.25,.08,w,4.5,.12);for(const u of[-10.6,-6.4])box(out,GL,u,2.55,.18,2.2,3.3,.08);
  box(out,'#a29b8c',cx-.2,FY/2,3.15,w-.4,FY,6.15);
  const sx=(x0+x1-.44)/2,sw=x1-.44-x0;
  for(let i=0;i<4;i++){const h=.22*(i+1),front=8.7-i*.62;box(out,'#bdb7a9',sx,h/2,front-.31,sw,h,.62);}}
 sign('কম্পিউটার সায়েন্স এন্ড ইঞ্জিনিয়ারিং',4.8,.55,-7.4,5.55,9.64,0,'#b09044','#1c1503');
 sign('ও জেনারেল সায়েন্স বিভাগ',4.8,.55,-7.4,5,9.64,0,'#b09044','#1c1503');
 /* the painted ramp: a solid slope directly left of the steps, rising from the court to the landing */
 {const u0=-19.9,u1=-13.52,vt=.1,vb=10,rh=.9,len=Math.hypot(vb-vt,rh);
  const c=document.createElement('canvas');c.width=512;c.height=576;const g=c.getContext('2d');g.fillStyle='#b9b4a8';g.fillRect(0,0,512,576);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
  const top=new T.Mesh(new T.PlaneGeometry(u1-u0,len),new T.MeshLambertMaterial({map:t}));top.rotation.x=-Math.PI/2+Math.atan2(rh,vb-vt);top.position.set((u0+u1)/2,rh/2+.13,(vt+vb)/2);top.applyMatrix4(frame);top.receiveShadow=true;out.add(top);
  const tri=(u,col)=>{const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([u,0,vt, u,rh+.13,vt, u,.13,vb, u,0,vt, u,.13,vb, u,0,vb],3));geo.computeVertexNormals();const m=new T.Mesh(geo,new T.MeshLambertMaterial({color:col,side:T.DoubleSide}));m.applyMatrix4(frame);out.add(m);};
  tri(u0,'#8f8b82');tri(u1,'#8f8b82');}
 for(const[u,v]of[[-11.9,10],[-3.2,10]]){box(out,'#2f7a46',u,.4,v,1.1,.55,.55);box(out,'#a8433c',u,.7,v,1.2,.08,.65);put(out,'ball','#3d7f33',u,1.15,v,.75,.95,.6);}
 frame=house;
 /* paved court with white lines */

 for(const u of[-2.6,-.4]){box(out,'#d9d9d4',u,.6,.5,.25,1.2,.25);put(out,'ball','#f4f4f0',u,1.25,.55,.8,.35,.6);}
 frame=null;const W=(u,v)=>[x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a)];
 for(const[u,v,w,d]of[[-23,9,19,10],[-20.5,-.5,14,9],[-17.25,-10.5,7.5,11],[-9,6,9,11],[-11,-6,5,15],[-3,-8,11,16],[14,-7.5,22,18],[26,-9.6,6,22.8]]){const[p,q]=W(u,v);solid(p,q,w,d,a);}
 for(const v of[5,13,20])lines.push([...W(-13,v),...W(18,v),4.5]);for(const u of[-30,-20])lines.push([...W(u,-12),...W(u,10),7]);}
/* Civil (CE) building, from the two walkway photos: brick wing, porch and pointed balconies in the inner corner, grey wing */
{const x=13.65,z=-1.4,a=83*Math.PI/180;at(x,z,a);const H=6*3.4,BR='#b4503a',GR='#c6ced3',LG='#d8dde0',CREAM='#e8dfc4',GL='#232a30',RIM='#a8544a',WOOD='#6b4432',OR='#b85c3c';
 /* a flat face: centre (cu,cv), ry turns it outwards; t runs along it, o sticks out */
 const face=(cu,cv,ry)=>(col,t,o,y,w,h,d)=>{const c=Math.cos(ry),sn=Math.sin(ry);box(out,col,cu+t*c+o*sn,y,cv-t*sn+o*c,w,h,d,ry);};
 const pane=(f,t,y,w,h,o=.08,n=0)=>{f(n%5==2?'lit':GL,t,o,y,w,h,.08);f(LG,t,o+.06,y,.09,h,.04);};
 const roof=(u0,u1,v0,v1,h=H)=>{const cu=(u0+u1)/2,cv=(v0+v1)/2,w=u1-u0,d=v1-v0;box(out,LG,cu,h+.55,cv,w+.7,1.1,d+.7);box(out,RIM,cu,h+1.15,cv,w+.85,.14,d+.85);box(out,'#8f9194',cu,h+1.25,cv,w-.2,.06,d-.2);};
 /* brick face: framed windows on the top storey, piers and grey window bays below */
 const brick=(cu,cv,len,ry)=>{const f=face(cu,cv,ry),n=Math.max(2,Math.round(len/3.3)),step=len/n;
  for(let i=0;i<n;i++){const t=-len/2+(i+.5)*step,y5=17;f(LG,t,.08,y5+1.7,2.3,2.5,.14);pane(f,t,y5+1.7,1.85,2.05,.17,i);
   f(GR,t,.05,8.5,step-.1,17,.1);for(let k=0;k<5;k++){const y=k*3.4;pane(f,t,y+1.9,step*.68,1.6,.12,i+k*2);pane(f,t,y+3,step*.68,.45,.12);f(LG,t,.25,y+.95,step-.1,.16,.4);}}
  for(let i=0;i<=n;i++){const t=-len/2+i*step,red=i%2==0;f(red?BR:GR,t,red?.3:.22,red?8.6:8.5,red?.95:.45,red?17.2:17,red?.6:.45);}
  f(BR,0,.04,17.05,len,.5,.14);};
 /* brick wing */
 box(out,BR,-22.5,H/2,2,18,H,36);roof(-31.5,-13.5,-16,20);brick(-22.5,20,18,0);brick(-31.5,2,36,-Math.PI/2);brick(-13.5,12.6,14.8,Math.PI/2);
 /* corner stack of open balconies: each one is a pointed, two-faced prow, as in the courtyard photo */
 const prism=(col,pts,y0,h)=>{const sh=new T.Shape();pts.forEach(([u,v],i)=>i?sh.lineTo(u,-v):sh.moveTo(u,-v));const m=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false}),M(col));m.rotation.x=-Math.PI/2;m.position.y=y0;m.applyMatrix4(frame);m.castShadow=m.receiveShadow=true;out.add(m);};
 {const A=[-13.45,5.2],B=[-10.1,4.1],C=[-8.8,.15],plan=(g=0)=>[[-13.5,0],[A[0],A[1]+g],[B[0]+g,B[1]+g],[C[0]+g,C[1]],[C[0]+g,0]],STEEL='#7d848a';
  box(out,GR,-11,H/2,-7,5,H,14);roof(-13.5,-8.5,-13,0);
  box(out,'#a39c8f',-11.2,12.3,.03,4.6,13.8,.06);box(out,'#958e82',-13.46,12.3,2.6,.06,13.8,5.2);box(out,GL,-13.42,12.3,1.5,.05,13.4,.8);
  box(out,CREAM,-13.35,12.4,5,.32,13.6,.32);box(out,CREAM,-8.85,12.4,.3,.34,13.6,.34);
  for(let k=0;k<4;k++){const y=5.6+k*3.4;prism(LG,plan(.14),y-.14,.14);prism('#b7b2a8',plan(-.05),y,.06);
   for(const[p,q]of[[A,B],[B,C]]){const dx=q[0]-p[0],dz=q[1]-p[1],L=Math.hypot(dx,dz),f=face((p[0]+q[0])/2,(p[1]+q[1])/2,Math.atan2(-dz,dx)),cw=L/3;
    f(GR,0,0,y+.47,L,.94,.18);f(GR,0,0,y+1.08,L,.07,.18);f(GR,0,0,y+1.73,L,.16,.22);
    for(let i=0;i<=3;i++)f(GR,-L/2+i*cw,0,y+1.3,.15,.75,.19);
    f(LG,0,-.02,y+1.39,cw-.12,.55,.12);
    for(const t of[-cw,cw])for(let j=0;j<3;j++)f(STEEL,t,0,y+1.24+j*.15,cw-.12,.035,.045);
    f(STEEL,0,.03,y+2.08,L+.06,.08,.08);for(let i=0;i<=3;i++)f(STEEL,-L/2+i*cw,.03,y+1.93,.05,.3,.05);}
   box(out,GR,B[0],y+.9,B[1],.2,1.8,.2,.2);}
  prism(GR,plan(.05),19.1,H-19.1);prism(LG,plan(.3),H,1.1);prism(RIM,plan(.4),H+1.1,.14);}
 box(out,GR,-9.5,H+2.6,-5,8,3.2,7);box(out,LG,-9.5,H+4.4,-5,9,.55,8);box(out,WOOD,-10,H+2.5,-1.45,1.3,2.2,.08);
 /* grey wing with pilasters, large windows near the corner and small ones further along */
 box(out,GR,.25,H/2,-8,17.5,H,16);roof(-8.5,9,-16,0);
 {const f=face(0,0,0);for(const t of[-5.2,-1.6])f(GR,t,.3,(6.1+H)/2,.55,H-6.1,.6);for(const t of[1.8,4.2,6.5,8.7])f(GR,t,.3,H/2,.55,H,.6);
  for(let k=0;k<6;k++){const y=k*3.4;if(k>1){for(const t of[-6.9,-3.4]){pane(f,t,y+1.7,1.9,1.9,.08,k);pane(f,t,y+3,1.9,.45);}f(LG,-3.4,.12,y+.2,10.2,.16,.2);}
   pane(f,.1,y+2,.7,1.6);for(const t of[2.5,3.4,5.35,7.6])pane(f,t,y+2,.55,1);f(LG,5.2,.12,y+.2,7,.16,.2);for(const t of[1,4.8,7.1])f('#2a2f33',t,.05,y+2.7,.2,.2,.04);}}
 /* orange end block with its painted ground-floor wall */
 box(out,OR,12,H/2,-6.5,6,H,19);roof(9,15,-16,3);
 {const f=face(12,3,0);for(const y of[5.4,15.8])f(LG,0,.04,y,6,.35,.08);for(const t of[-2.8,2.8])f(OR,t,.25,H/2,.5,H,.5);}
 /* window grids on the outer faces */
 faceWin(-8,-16,46,Math.PI,6,BR,'lit');faceWin(15,-6.5,18,Math.PI/2,6,OR,'lit');
 /* roof tanks and stair head */
 for(const[u,v]of[[-27,-6],[-25,-6],[-23,-6],[3,-9],[5,-9]]){cyl(out,'#17191b',u,H+2.3,v,1.6,2);cyl(out,'#2b2e31',u,H+3.4,v,1,.25);}
 const house=frame.clone();frame=house.clone().multiply(new T.Matrix4().makeTranslation(-13.5,0,-2.5).multiply(new T.Matrix4().makeRotationY(Math.PI/2)));
 /* entrance porch: flat canopy on slim pillars, raised landing, painted steps, side wall on the right */
 {const x0=-13.5,x1=-2.5,cx=(x0+x1)/2,w=x1-x0,FY=.88;
  box(out,GR,cx,5.3,4.8,w,1.6,9.6);box(out,RIM,cx,6.14,4.85,w+.3,.12,9.8);box(out,'#9b978d',cx,6.22,4.8,w-.45,.06,9.2);
  box(out,GR,x0+.15,6.4,7.4,.25,.55,2.6);box(out,RIM,x0+.15,6.72,7.4,.35,.1,2.7);
  for(const v of[9.3,5.6,1])box(out,v>9?LG:CREAM,x0+.28,2.25,v,.46,4.5,.46);
  box(out,CREAM,x1-.22,2.25,4.7,.44,4.5,9.2);box(out,'#2f3438',x1-.22,.3,4.7,.48,.6,9.24);
  box(out,CREAM,cx,2.25,.08,w,4.5,.12);for(const u of[-10.6,-6.4])box(out,GL,u,2.55,.18,2.2,3.3,.08);
  box(out,'#a29b8c',cx-.2,FY/2,3.15,w-.4,FY,6.15);
  const sx=(x0+x1-.44)/2,sw=x1-.44-x0;
  for(let i=0;i<4;i++){const h=.22*(i+1),front=8.7-i*.62;box(out,'#bdb7a9',sx,h/2,front-.31,sw,h,.62);}}
 sign('সিভিল ইঞ্জিনিয়ারিং বিভাগ',5.2,1,-8,5.3,9.64,0,'#eeeee8','#22262b');
 sign('সিভিল ইঞ্জিনিয়ারিং বিভাগ',3.4,.75,-13.66,5.3,5,-Math.PI/2,'#d4a92e','#1c1503');
 /* painted ramp up to the gate, on the grey-wall side of the porch */
 {const x2=-18.8,x3=-13.5,z0=.4,z1=4.4,rh=.9,cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d');g.fillStyle='#b9b4a8';g.fillRect(0,0,256,256);
  const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([x2,.14,z1, x3,rh,z1, x3,rh,z0, x2,.14,z1, x3,rh,z0, x2,.14,z0],3));geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));geo.computeVertexNormals();
  const m=new T.Mesh(geo,new T.MeshLambertMaterial({map:t,side:T.DoubleSide}));m.applyMatrix4(frame);out.add(m);
  for(const z of[z0,z1]){const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute([x2,0,z, x3,rh,z, x3,0,z],3));sg.computeVertexNormals();const k=new T.Mesh(sg,new T.MeshLambertMaterial({color:'#6d7268',side:T.DoubleSide}));k.applyMatrix4(frame);out.add(k);}}
 frame=house;
 /* courtyard: paving, the painted welcome and CEB, wash basins */
 box(out,'#aaa498',-2,.09,11,23,.06,22);for(const u of[3,6,9])box(out,'#dedcd4',u,.135,16,.1,.02,10);for(const v of[12,16,20])box(out,'#dedcd4',5,.135,v,9,.02,.1);
 for(const u of[-2,.6]){box(out,'#d9d9d4',u,.6,.6,.25,1.2,.25);put(out,'ball','#f4f4f0',u,1.25,.65,.8,.35,.6);}
 for(const[txt,sub,px,pz,w,h]of[['CIVIL','WELCOME',-.5,7,7,2.7]]){const cv=document.createElement('canvas');cv.width=512;cv.height=200;const g=cv.getContext('2d');g.textAlign='center';g.fillStyle='#f3f0e6';g.font='bold '+(sub?100:150)+'px sans-serif';g.fillText(txt,256,sub?90:150);if(sub){g.font='bold 62px sans-serif';g.fillText(sub,256,172);}
  const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;const geo=new T.PlaneGeometry(w,h);geo.rotateX(-Math.PI/2);geo.rotateY(Math.PI/2);const m=new T.Mesh(geo,new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));m.position.set(px,.27,pz);m.applyMatrix4(frame);out.add(m);}
 frame=null;const W=(u,v)=>[x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a)];
 for(const[u,v,w,d]of[[-22.5,2,18,36],[-11,-6,5,15],[.25,-8,17.5,16],[12,-6.5,6,19],[-9,6,9,11]]){const[p,q]=W(u,v);solid(p,q,w,d,a);}
 for(const u of[-27,-18])lines.push([...W(u,-12),...W(u,16),7]);for(const u of[-4,4])lines.push([...W(u,4),...W(u,20),5]);}
/* EEE building, from the walkway photo; same plan as Civil: brick wing, porch and pointed balconies in the inner corner, grey wing */
{const x=72.5,z=32.9,a=184*Math.PI/180;at(x,z,a);const H=6*3.4,BR='#b4503a',GR='#c5cacb',LG='#d8dde0',CREAM='#e8dfc4',GL='#232a30',RIM='#a8544a',WOOD='#6b4432',OR='#c5cacb';
 /* a flat face: centre (cu,cv), ry turns it outwards; t runs along it, o sticks out */
 const face=(cu,cv,ry)=>(col,t,o,y,w,h,d)=>{const c=Math.cos(ry),sn=Math.sin(ry);box(out,col,cu+t*c+o*sn,y,cv-t*sn+o*c,w,h,d,ry);};
 const pane=(f,t,y,w,h,o=.08,n=0)=>{f(n%5==2?'lit':GL,t,o,y,w,h,.08);f(LG,t,o+.06,y,.09,h,.04);};
 const roof=(u0,u1,v0,v1,h=H)=>{const cu=(u0+u1)/2,cv=(v0+v1)/2,w=u1-u0,d=v1-v0;box(out,LG,cu,h+.55,cv,w+.7,1.1,d+.7);box(out,RIM,cu,h+1.15,cv,w+.85,.14,d+.85);box(out,'#8f9194',cu,h+1.25,cv,w-.2,.06,d-.2);};
 /* brick face: framed windows on the top storey, piers and grey window bays below */
 const brick=(cu,cv,len,ry)=>{const f=face(cu,cv,ry),n=Math.max(2,Math.round(len/3.3)),step=len/n;
  for(let i=0;i<n;i++){const t=-len/2+(i+.5)*step,y5=17;f(LG,t,.08,y5+1.7,2.3,2.5,.14);pane(f,t,y5+1.7,1.85,2.05,.17,i);
   f(GR,t,.05,8.5,step-.1,17,.1);for(let k=0;k<5;k++){const y=k*3.4;pane(f,t,y+1.9,step*.68,1.6,.12,i+k*2);pane(f,t,y+3,step*.68,.45,.12);f(LG,t,.25,y+.95,step-.1,.16,.4);}}
  for(let i=0;i<=n;i++){const t=-len/2+i*step,red=i%2==0;f(red?BR:GR,t,red?.3:.22,red?8.6:8.5,red?.95:.45,red?17.2:17,red?.6:.45);}
  f(BR,0,.04,17.05,len,.5,.14);};
 /* brick wing */
 box(out,BR,-22.5,H/2,2,18,H,36);roof(-31.5,-13.5,-16,20);brick(-22.5,20,18,0);brick(-31.5,2,36,-Math.PI/2);brick(-13.5,12.6,14.8,Math.PI/2);
 /* corner stack of open balconies: each one is a pointed, two-faced prow, as in the courtyard photo */
 const prism=(col,pts,y0,h)=>{const sh=new T.Shape();pts.forEach(([u,v],i)=>i?sh.lineTo(u,-v):sh.moveTo(u,-v));const m=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false}),M(col));m.rotation.x=-Math.PI/2;m.position.y=y0;m.applyMatrix4(frame);m.castShadow=m.receiveShadow=true;out.add(m);};
 {const A=[-13.45,5.2],B=[-10.1,4.1],C=[-8.8,.15],plan=(g=0)=>[[-13.5,0],[A[0],A[1]+g],[B[0]+g,B[1]+g],[C[0]+g,C[1]],[C[0]+g,0]],STEEL='#7d848a';
  box(out,GR,-11,H/2,-7,5,H,14);roof(-13.5,-8.5,-13,0);
  box(out,'#a39c8f',-11.2,12.3,.03,4.6,13.8,.06);box(out,'#958e82',-13.46,12.3,2.6,.06,13.8,5.2);box(out,GL,-13.42,12.3,1.5,.05,13.4,.8);
  box(out,CREAM,-13.35,12.4,5,.32,13.6,.32);box(out,CREAM,-8.85,12.4,.3,.34,13.6,.34);
  for(let k=0;k<4;k++){const y=5.6+k*3.4;prism(LG,plan(.14),y-.14,.14);prism('#b7b2a8',plan(-.05),y,.06);
   for(const[p,q]of[[A,B],[B,C]]){const dx=q[0]-p[0],dz=q[1]-p[1],L=Math.hypot(dx,dz),f=face((p[0]+q[0])/2,(p[1]+q[1])/2,Math.atan2(-dz,dx)),cw=L/3;
    f(GR,0,0,y+.47,L,.94,.18);f(GR,0,0,y+1.08,L,.07,.18);f(GR,0,0,y+1.73,L,.16,.22);
    for(let i=0;i<=3;i++)f(GR,-L/2+i*cw,0,y+1.3,.15,.75,.19);
    f(LG,0,-.02,y+1.39,cw-.12,.55,.12);
    for(const t of[-cw,cw])for(let j=0;j<3;j++)f(STEEL,t,0,y+1.24+j*.15,cw-.12,.035,.045);
    f(STEEL,0,.03,y+2.08,L+.06,.08,.08);for(let i=0;i<=3;i++)f(STEEL,-L/2+i*cw,.03,y+1.93,.05,.3,.05);}
   box(out,GR,B[0],y+.9,B[1],.2,1.8,.2,.2);}
  prism(GR,plan(.05),19.1,H-19.1);prism(LG,plan(.3),H,1.1);prism(RIM,plan(.4),H+1.1,.14);}
 box(out,GR,-9.5,H+2.6,-5,8,3.2,7);box(out,LG,-9.5,H+4.4,-5,9,.55,8);box(out,WOOD,-10,H+2.5,-1.45,1.3,2.2,.08);
 /* grey wing with pilasters, large windows near the corner and small ones further along */
 box(out,GR,.25,H/2,-8,17.5,H,16);roof(-8.5,9,-16,0);
 {const f=face(0,0,0);for(const t of[-5.2,-1.6])f(GR,t,.3,(6.1+H)/2,.55,H-6.1,.6);for(const t of[1.8,4.2,6.5,8.7])f(GR,t,.3,H/2,.55,H,.6);
  for(let k=0;k<6;k++){const y=k*3.4;if(k>1){for(const t of[-6.9,-3.4]){pane(f,t,y+1.7,1.9,1.9,.08,k);pane(f,t,y+3,1.9,.45);}f(LG,-3.4,.12,y+.2,10.2,.16,.2);}
   pane(f,.1,y+2,.7,1.6);for(const t of[2.5,3.4,5.35,7.6])pane(f,t,y+2,.55,1);f(LG,5.2,.12,y+.2,7,.16,.2);for(const t of[1,4.8,7.1])f('#2a2f33',t,.05,y+2.7,.2,.2,.04);}}
 /* orange end block with its painted ground-floor wall */
 box(out,OR,12,H/2,-6.5,6,H,19);roof(9,15,-16,3);
 {const f=face(12,3,0);for(const y of[5.4,15.8])f(LG,0,.04,y,6,.35,.08);for(const t of[-2.8,2.8])f(OR,t,.25,H/2,.5,H,.5);}
 /* window grids on the outer faces */
 faceWin(-8,-16,46,Math.PI,6,BR,'lit');faceWin(15,-6.5,18,Math.PI/2,6,OR,'lit');
 /* roof tanks and stair head */
 for(const[u,v]of[[-27,-6],[-25,-6],[-23,-6],[3,-9],[5,-9]]){cyl(out,'#17191b',u,H+2.3,v,1.6,2);cyl(out,'#2b2e31',u,H+3.4,v,1,.25);}
 const house=frame.clone();frame=house.clone().multiply(new T.Matrix4().makeTranslation(-13.5,0,-2.5).multiply(new T.Matrix4().makeRotationY(Math.PI/2)));
 /* entrance porch: flat canopy on slim pillars, raised landing, painted steps, side wall on the right */
 {const x0=-13.5,x1=-2.5,cx=(x0+x1)/2,w=x1-x0,FY=.88;
  box(out,GR,cx,5.3,4.8,w,1.6,9.6);box(out,RIM,cx,6.14,4.85,w+.3,.12,9.8);box(out,'#9b978d',cx,6.22,4.8,w-.45,.06,9.2);
  box(out,GR,x0+.15,6.4,7.4,.25,.55,2.6);box(out,RIM,x0+.15,6.72,7.4,.35,.1,2.7);
  for(const v of[9.3,5.6,1])box(out,v>9?LG:CREAM,x0+.28,2.25,v,.46,4.5,.46);
  box(out,CREAM,x1-.22,2.25,4.7,.44,4.5,9.2);box(out,'#2f3438',x1-.22,.3,4.7,.48,.6,9.24);
  box(out,'#101316',x1-.46,2.55,2.3,.05,3.35,3.4);for(let v=.6;v<=4.01;v+=.26)box(out,'#5a6068',x1-.5,2.55,v,.04,3.35,.045);for(const y of[1.4,2.6,3.8])box(out,'#5a6068',x1-.52,y,2.3,.04,.06,3.4);
  box(out,CREAM,cx,2.25,.08,w,4.5,.12);for(const u of[-10.6,-6.4])box(out,GL,u,2.55,.18,2.2,3.3,.08);
  box(out,'#a29b8c',cx-.2,FY/2,3.15,w-.4,FY,6.15);
  const sx=(x0+x1-.44)/2,sw=x1-.44-x0;
  for(let i=0;i<4;i++){const h=.22*(i+1),front=8.7-i*.62;box(out,'#bdb7a9',sx,h/2,front-.31,sw,h,.62);}}
 sign('ইলেকট্রিক্যাল এন্ড ইলেকট্রনিক',3.8,.6,-13.66,5.55,5,-Math.PI/2,'#d4a92e','#1c1503');
 sign('ইঞ্জিনিয়ারিং বিভাগ',3.8,.6,-13.66,4.98,5,-Math.PI/2,'#d4a92e','#1c1503');
 /* flower vine on the middle pillar and the green event banner */
 for(let i=0;i<20;i++)box(out,['#d8643c','#3d7f33','#e8b23a','#3d7f33'][i%4],-13.47,.6+i*.16,5.6+(i%2?.12:-.12),.05,.13,.13);
 sign('STEM 2.0',2.4,1.8,-5.6,1.95,.3,0,'#b9d64a','#1c2415');
 /* painted ramp up to the gate, on the grey-wall side of the porch */
 {const x2=-18.8,x3=-13.5,z0=.4,z1=4.4,rh=.9,cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d');g.fillStyle='#b9b4a8';g.fillRect(0,0,256,256);
  const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([x2,.14,z1, x3,rh,z1, x3,rh,z0, x2,.14,z1, x3,rh,z0, x2,.14,z0],3));geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));geo.computeVertexNormals();
  const m=new T.Mesh(geo,new T.MeshLambertMaterial({map:t,side:T.DoubleSide}));m.applyMatrix4(frame);out.add(m);
  for(const z of[z0,z1]){const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute([x2,0,z, x3,rh,z, x3,0,z],3));sg.computeVertexNormals();const k=new T.Mesh(sg,new T.MeshLambertMaterial({color:'#6d7268',side:T.DoubleSide}));k.applyMatrix4(frame);out.add(k);}}
 frame=house;
 /* courtyard: paving, the painted welcome and CEB, wash basins */
 box(out,'#aaa498',-2,.09,11,23,.06,22);for(const u of[3,6,9])box(out,'#dedcd4',u,.135,16,.1,.02,10);for(const v of[12,16,20])box(out,'#dedcd4',5,.135,v,9,.02,.1);
 for(const u of[-2,.6]){box(out,'#d9d9d4',u,.6,.6,.25,1.2,.25);put(out,'ball','#f4f4f0',u,1.25,.65,.8,.35,.6);}
 for(const[txt,sub,px,pz,w,h]of[['EEE','',-11.1,20,3.6,1.5]]){const cv=document.createElement('canvas');cv.width=512;cv.height=200;const g=cv.getContext('2d');g.textAlign='center';g.fillStyle='#f3f0e6';g.font='bold '+(sub?100:150)+'px sans-serif';g.fillText(txt,256,sub?90:150);if(sub){g.font='bold 62px sans-serif';g.fillText(sub,256,172);}
  const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;const geo=new T.PlaneGeometry(w,h);geo.rotateX(-Math.PI/2);const m=new T.Mesh(geo,new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));m.position.set(px,.27,pz);m.applyMatrix4(frame);out.add(m);}
 frame=null;const W=(u,v)=>[x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a)];
 for(const[u,v,w,d]of[[-22.5,2,18,36],[-11,-6,5,15],[.25,-8,17.5,16],[12,-6.5,6,19],[-9,6,9,11]]){const[p,q]=W(u,v);solid(p,q,w,d,a);}
 for(const u of[-27,-18])lines.push([...W(u,-12),...W(u,16),7]);for(const u of[-4,4])lines.push([...W(u,4),...W(u,20),5]);}
/* window rows on a face of the current block: (cu,cv) is the face centre, ry turns it outwards */
function faceWin(cu,cv,len,ry,floors,strip,lit){const c=Math.cos(ry),sn=Math.sin(ry),n=Math.max(1,Math.round(len/4.2)),step=len/n;
 const at2=(col,t,o,y,w,h,d)=>box(out,col,cu+t*c+o*sn,y,cv-t*sn+o*c,w,h,d,ry);
 for(let i=0;i<n;i++){const t=-len/2+(i+.5)*step;at2(strip,t,.06,floors*1.7,2.2,floors*3.4,.1);
  for(let k=0;k<floors;k++){at2(lit&&(i*2+k*3)%5<2?lit:'#27333b',t,.15,k*3.4+2,1.6,1.7,.08);at2('#e6e0d6',t,.3,k*3.4+1.05,2.4,.16,.45);}}}
/* library: pale block, brick top band, projecting centre bay */
await ldStep(62,'Adding library & landmarks');
{const[x,z]=P(125,470),a=84*Math.PI/180,W=37,D=14.5;at(x,z,a);const f=D/2;
 box(out,'#d8cfcb',0,10,0,W,20,D);box(out,'#b9634c',0,18,0,W+.15,4,D+.15);box(out,TRIM,0,20.4,0,W+1,.8,D+1);
 for(let u=-15;u<=15;u+=5){box(out,TRIM,u,18.2,f+.12,2.3,1.9,.15);box(out,'#27333b',u,18.2,f+.2,1.8,1.45,.1);}
 for(const u of[-10,-5,0,5,10])for(const y of[14.6,15.5])box(out,'#2a3238',u,y,f+.05,2,.65,.1);
 box(out,'#b9634c',0,8.9,f+1.4,23,10.2,2.8);box(out,'#8f4a38',0,14.15,f+1.4,23.4,.35,3.1);
 for(let u=-6.6;u<=6.7;u+=1.9)for(const y of[6,9,12]){box(out,'#222b31',u,y+.35,f+2.85,1.35,1.9,.1);box(out,'#ded8d0',u,y-.9,f+2.85,1.35,.55,.1);}
 for(const u of[-9,-4.5,0,4.5,9])box(out,'#eeeae2',u,2,f+3.2,.6,4,.6);
 box(out,'#23282b',0,1.6,f+.1,5,3.2,.2);for(const u of[-14,-8,8,14])box(out,'#2a3238',u,2.2,f+.1,2.6,2,.15);
 /* back and ends, as in the drone view from behind: pale wing to the north, brick piers to the south */
 box(out,'#e6d8d2',9,10,-f-.06,19,20,.1);faceWin(9,-f-.12,18,Math.PI,6,'#e6d8d2');faceWin(-9.5,-f,17,Math.PI,6,'#a84a36');for(const u of[-18,-13.8,-9.5,-5.2,-1])box(out,'#a84a36',u,10,-f-.35,1.5,20,.7);
 faceWin(-W/2,0,D-2,-Math.PI/2,6,'#e6d8d2');faceWin(W/2,0,D-2,Math.PI/2,6,'#e6d8d2');
 box(out,'#e6d8d2',5,22.6,-2,7,3.8,6);box(out,TRIM,5,24.8,-2,8,.6,7);
 sign('MUET chai',4.5,1.5,-15.5,1.3,f+.2,0,'#d8cfcb','#a3222b');
 sign('লাইব্রেরী',9,1.1,0,4.5,f+2.9,0);
 frame=null;solid(x,z,W,D+6,a);}
/* small pump house */
{const x=-61,z=-49.6;box(out,'#d9d6c8',x,1.8,z,6,3.6,5);put(out,'leaf','#8b897f',x,4.4,z,9.4,1.8,8,Math.PI/4);box(out,'#4a3425',x,1.3,z+2.55,1.6,2.6,.1);solid(x,z,6,5);}
/* goal posts and the pine by the Minar */
{for(const[px,py]of[[320,455],[345,700]]){const[x,z]=P(px,py);for(const u of[-2,2])box(out,'#3d5a4a',x+u,.9,z,.12,1.8,.12);box(out,'#3d5a4a',x,1.8,z,4.1,.12,.12);}
 const[x,z]=P(560,440);cyl(out,'#5a4030',x,4,z,.45,8);for(let i=0;i<7;i++)put(out,'leaf','#245c2e',x,2.5+i*1.05,z,5-i*.55,1.5,5-i*.55,i*.6);}
/* Muktijoddha Hall: the same raised two-storey entrance as Amar Ekushey Hall, on the face beside the red tin shed.
   u runs along the wall, v comes out from it. The walkway spur passes underneath, between the columns. */
{const x=-53.2,z=50,a=1.028,WH='#e4e2da',BR='#a84a36',DARK='#2a3034',CAP='#d9d8d2';at(x,z,a);
 box(out,WH,0,5.2,5,13,3.8,10);box(out,CAP,0,7.4,5.8,14.6,.7,11.6);box(out,CAP,0,3.45,5.8,14,.35,11.6);
 for(const u of[-4.5,0,4.5]){box(out,BR,u,5.3,10.04,2.8,2.6,.1);box(out,DARK,u,5.3,10.1,1,1.6,.08);}
 for(const s of[-1,1])for(const v of[2.4,7.6]){box(out,BR,s*6.54,5.3,v,.1,2.6,3.4);box(out,DARK,s*6.6,5.3,v,.08,1.6,1);}
 for(const[u,v]of[[-6,.6],[-6,5.2],[-6,11],[0,.6],[6,.6],[6,5.2],[6,11.35]])box(out,WH,u,1.7,v,.55,3.4,.55);
 box(out,BR,0,1.7,1.5,9,3.4,3);box(out,'lit',0,1.5,3.05,2,2.8,.08);
 frame=null;const W=(u,v)=>[x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a)];
 solid(...W(0,1.5),9,3,a);lines.push([...W(0,0),...W(0,12),7.5]);}
/* stair towers on the halls */
for(const[px,py,dg]of[[97,655,-30],[96,903,-30]]){const[x,z]=P(px,py);at(x,z,dg*Math.PI/180);box(out,'#c05530',0,10.5,0,7,21,7);box(out,TRIM,0,21.3,0,8,.6,8);for(let y=3;y<20;y+=3.4)box(out,'#25323a',0,y,3.55,2.4,1.8,.1);frame=null;solid(x,z,7,7,dg*Math.PI/180);}
/* blue practice pitch */


/* Shaheed Minar */
const[mx,mz]=P(570,416);
at(mx,mz,-135*Math.PI/180);
for(let i=0;i<4;i++)put(out,'hex',i==3?'#8f8a86':'#e6e1d5',0,.2+i*.34,0,15-i*1.6,.4,15-i*1.6);
minarAt=[mx+Math.sin(-Math.PI*.75)*-2.6,mz+Math.cos(-Math.PI*.75)*-2.6];
box(out,'#b9b2a2',0,.1,8.1,8.4,.2,1.1);box(out,'#5b4030',0,.16,8.1,8,.2,.8);
for(let i=0;i<70;i++){const x=(rnd()-.5)*7.8,z=8.1+(rnd()-.5)*.65;put(out,'ball','#3f7d34',x,.32,z,.3,.22,.3);put(out,'ball',['#e23b2e','#f2b21b','#ffffff','#e44d94'][i%4],x+(rnd()-.5)*.15,.46,z,.13,.11,.13);}
frame=null;solid(mx,mz,13,13);
/* lamp posts beside the walkways */
{const done=[];for(const[a,b,c,d,h]of lines){const L=Math.hypot(c-a,d-b);for(let t=6;t<L&&done.length<40;t+=16){const nx=-(d-b)/L,nz=(c-a)/L,x=a+(c-a)*t/L+nx*(h+.7),z=b+(d-b)*t/L+nz*(h+.7);
if(!inside(x,z)||done.some(q=>Math.hypot(q[0]-x,q[1]-z)<13)||solids.some(([sx,sz,w,dd])=>Math.hypot(sx-x,sz-z)<Math.min(w,dd)+.5))continue;done.push([x,z]);trunks.push([x,z]);
cyl(out,'#2f3a40',x,2.1,z,.16,4.2);box(out,'#2f3a40',x,4.25,z,.5,.1,.5);put(out,'ball','#fff1b8',x,4.05,z,.42,.34,.42);}}}
/* electric poles and wires along the front road */
{const q=[[11,-128],[35,-99],[62,-68],[95,-31],[128,9]],pts=[];for(let i=0;i<q.length-1;i++){const[a,b]=q[i],[c,d]=q[i+1],L=Math.hypot(c-a,d-b);for(const t of[0,.5])pts.push([a+(c-a)*t-(d-b)/L*6,b+(d-b)*t+(c-a)/L*6]);}
pts.forEach(([x,z],i)=>{cyl(out,'#b9b5ab',x,4,z,.34,8);box(out,'#4a4a4a',x,7.7,z,1.5,.1,.14);const n=pts[i+1];if(n){const dx=n[0]-x,dz=n[1]-z;for(const y of[7.75,7.2,6.7])box(out,'#222222',x+dx/2,y,z+dz/2,.035,.035,Math.hypot(dx,dz),Math.atan2(dx,dz));}});}

/* fountain with lotus and cranes */
const[fx,fz]=P(695,625);
const ring=(r,h,y,c)=>{const n=36;for(let i=0;i<n;i++){const a=i/n*6.283;box(out,c,fx+Math.cos(a)*r,y,fz+Math.sin(a)*r,.45,h,r*6.4/n,-a);}};
ring(6,1,.5,'#b9a79c');ring(4.2,1.6,.8,'#a8968c');
cyl(out,'#2aa6c8',fx,.7,fz,8.2,1.2);cyl(out,'#1f7a45',fx,2.3,fz,.45,2.6);
for(let i=0;i<8;i++){const a=i*.785;put(out,'ball','#1f7a45',fx+Math.cos(a)*1.25,3.8,fz+Math.sin(a)*1.25,2,.35,1,-a,0,.75);if(i%2==0)put(out,'ball','#f7f7f2',fx+Math.cos(a)*.6,4.1,fz+Math.sin(a)*.6,1.4,.3,.7,-a,0,1.05);put(out,'ball','#f7f7f2',fx+Math.cos(a+.4)*.6,4,fz+Math.sin(a+.4)*.6,1.3,.3,.6,-a-.4,0,1);}
for(const a of[.4,2.3,4.4]){const x=fx+Math.cos(a)*3,z=fz+Math.sin(a)*3;box(out,'#444',x,1.7,z,.08,1,.08);put(out,'ball','#fff',x,2.3,z,1.3,.6,.7,-a);box(out,'#fff',x+Math.cos(a)*.6,2.95,z+Math.sin(a)*.6,.14,1.3,.14);put(out,'ball','#fff',x+Math.cos(a)*.65,3.6,z+Math.sin(a)*.65,.4,.3,.3,-a);}
solid(fx,fz,12,12);

/* trees and palms */
await ldStep(74,'Planting trees & surroundings');
const free=(x,z,p)=>!solids.some(([cx,cz,hw,hd,c,s])=>{const dx=x-cx,dz=z-cz;return Math.abs(dx*c-dz*s)<hw+p&&Math.abs(dx*s+dz*c)<hd+p;});
function tree(x,z,s){if(treeOnWalk(x,z))s=.001;else trunk(x,z);cyl(out,'#6b4a32',x,1.6*s,z,.45*s,3.2*s);cyl(out,'#e8e8e2',x,.45,z,.47*s,.9);for(let i=0;i<4;i++)put(out,'ball',['#2f6b2c','#3d7f33','#4a8c35'][rnd()*3|0],x+(rnd()-.5)*2.4*s,(3.6+rnd()*1.6)*s,z+(rnd()-.5)*2.4*s,3*s,2.5*s,3*s);}
function treeOnWalk(x,z){const q=new T.Vector3(x,0,z);if(frame)q.applyMatrix4(frame);return onWalk(q.x,q.z);}
function palm(x,z,s){if(treeOnWalk(x,z))s=.001;else trunk(x,z);cyl(out,'#8a7558',x,3.5*s,z,.4,7*s);for(let i=0;i<7;i++){const a=i*.9;put(out,'leaf','#3b7a2e',x+Math.sin(a)*1.6*s,6.8*s,z+Math.cos(a)*1.6*s,.9*s,3.6*s,.15,a,1.95);}}
const lawn=(x,z)=>Math.hypot((x+25)/19,(z+7)/36)<1||Math.hypot((x+6)/17,(z-42)/11)<1;
for(let i=0,n=0;i<4000&&n<230;i++){const x=rnd()*220-105,z=rnd()*230-115;if(inside(x,z)&&free(x,z,3)&&!onLine(x,z,2)&&!lawn(x,z)){tree(x,z,.55+rnd()*.5);n++;}}
/* names from the map */
const labelList=[];
function paint([c,text,t]){const g=c.getContext('2d'),s=text.toUpperCase();g.clearRect(0,0,c.width,c.height);g.font='600 40px "Hind Siliguri",system-ui,sans-serif';g.letterSpacing='5px';g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
g.strokeStyle='#0009';g.lineWidth=7;g.strokeText(s,512,36);g.fillStyle='#fff';g.fillText(s,512,36);
const w=Math.min(g.measureText(s).width*.45,190);g.fillStyle='#ffd166';g.fillRect(512-w/2,66,w,3);g.beginPath();g.moveTo(512,70);g.lineTo(520,80);g.lineTo(512,90);g.lineTo(504,80);g.fill();t.needsUpdate=true;}
function label(text,px,py,y){if(!label.more){label.more=1;label('শহীদ মিনার',570,416,11);}const c=document.createElement('canvas');c.width=1024;c.height=96;const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const item=[c,text,t];labelList.push(item);paint(item);const m=new T.Sprite(new T.SpriteMaterial({map:t,fog:false,sizeAttenuation:false,depthWrite:false}));const[x,z]=P(px,py);m.position.set(x,y,z);m.scale.set(.4,.0375,1);out.add(m);}
label('Central Mosque',664,880,16);label('CE Building',455,570,28);label('EEE Building',760,760,28);label('Library',125,470,27);label('CSE Building',440,280,28);label('Admin',672,495,24);label('Amar Ekushey Hall',392,920,24);label('Muktijoddha Hall',140,760,24);label('Muktijoddha Taramon Bibi Hall',280,165,25);

/* roads and neighbours, placed from the drone and satellite pictures */
{const road=(pts,w,c,y)=>path(pts,w,c,y);
 const n401=[[-420,-36],[-270,-77],[-170,-104],[-70,-137],[10,-148],[70,-164],[137,-175],[274,-197],[446,-216]];
 road(n401,13,'#8f8d88',.135);
 road([[22,-114],[36,-135],[58,-161]],8,'#aaa79f',.145);road([[22,-114],[-8,-133],[-48,-141]],7,'#aaa79f',.15);
 const n309=[[11,-128],[35,-99],[62,-68],[95,-31],[128,9],[216,114]];
{const road=[[-170,-104],[-70,-137],[10,-148],[70,-164],[137,-175]],clear=(x,z)=>!solids.some(([sx,sz,w,d])=>Math.hypot(sx-x,sz-z)<Math.max(w,d)/2+3);
const names=['মইনুল স্টোর','রাইয়ান এন্টারপ্রাইজ','মায়ের দোয়া হোটেল','মুমিন স্টোর','ভাই ভাই ফার্মেসি','নিউ স্টুডিও','ফল ভাণ্ডার','চা ও নাস্তা'],cols=['#1565a8','#b3232a','#1d6b45','#c76a12'];let n=0,prev=null;
for(let i=0;i<road.length-1;i++){const[a,b]=road[i],[c,d]=road[i+1],L=Math.hypot(c-a,d-b),ux=(c-a)/L,uz=(d-b)/L;
for(let t=3;t<L;t+=7){for(const side of[-1,1]){const x=a+ux*t-uz*16*side,z=b+uz*t+ux*16*side;const ry=Math.atan2(uz*side,-ux*side);if(!clear(x,z)||!clearShop(x,z,6,6,ry))continue;
if(n%7==6){cyl(out,'#5a4030',x,2,z,.4,4);put(out,'leaf','#2f7a36',x,6,z,4,6,4);n++;continue;}
at(x,z,ry);box(out,['#8d5a48','#2f6f55','#b9b2a2','#7a7f86'][n%4],0,1.4,-.9,5.6,2.8,2.4);box(out,'#23201d',0,1.1,.33,4.4,2.1,.08);box(out,'#8b9096',0,3,.1,6,.12,4,0,.14);
for(let k=0;k<14;k++)put(out,'ball',['#e23b2e','#f2b21b','#2e9e4f','#2b6fd1'][k%4],-1.9+(k%7)*.62,.9+(k/7|0)*.65,.45,.34,.5,.2);
sign(names[n%8],5,1,0,3.6,1.3,0,cols[n%4],'#ffffff');frame=null;shopSolid(x,z,6,6,ry);n++;}}
for(let t=0;t<L;t+=22){const x=a+ux*t+uz*7,z=b+uz*t-ux*7;cyl(out,'#b9b5ab',x,4.5,z,.34,9);box(out,'#4a4a4a',x,8.6,z,1.6,.1,.14);const len_=Math.min(22,L-t);for(const y of[8.65,8.1,7.6])box(out,'#222222',x+ux*len_/2,y,z+uz*len_/2,.035,.035,len_,Math.atan2(ux,uz));}}
/* island with the round emblem, between the two lanes at the junction */
at(10,-148,Math.atan2(-15,60));box(out,'#b9b5ab',0,.4,0,1.3,.8,9);box(out,'#6d6a63',0,3,0,.5,4.4,3.6);
for(const x of[-.3,.3]){for(const[r,c]of[[3,'#e8ecec'],[2.3,'#2b6f7a'],[1.5,'#e8ecec'],[.7,'#3a3a3a']])put(out,'ball',c,x*(1+(3-r)*.12),3.4,0,.08,r,r);}
for(const[x,ry]of[[-.67,-Math.PI/2],[.67,Math.PI/2]])sign('বাইপাস মোড়',7,.6,x,.45,0,ry,'#f2c21b','#a3161a');frame=null;}
 for(let i=0;i<n309.length-1;i++){const[a,b]=n309[i],[c,d]=n309[i+1],L=Math.hypot(c-a,d-b),r=Math.atan2(c-a,d-b);
  for(let t=4;t<L;t+=9)box(out,'#e8e6da',a+(c-a)*t/L,.19,b+(d-b)*t/L,.25,.02,3.5,r);}
 /* vehicles: green auto-rickshaws, buses and trucks */
 const house=(x,z,w,d,fl,st,a=0)=>{at(x,z,a);block(0,0,w,d,fl,st);frame=null;solid(x,z,w+2,d+2,a);};
 /* Teachers & Staff Quarters: three matching blocks (the red one near the junction makes four) inside the area marked on the satellite picture */
 for(const[x,z]of[[105,-92],[121,-61],[134,-29]])house(x,z,14,18,5,'greyw',.1);
 label('Teachers & Staff Quarters',965,285,27);
 /* corner building at the bypass: grey with red pillars and balconies */
 {at(64,-124,.75);block(0,0,26,28,6,'greyw');
  for(const s of[-1,1]){for(const v of[-13,-4.5,4.5,13])box(out,'#b3382c',s*13.3,10.2,v,.7,20.4,1.1);for(const u of[-12,-4,4,12])box(out,'#b3382c',u,10.2,s*14.3,1.1,20.4,.7);
   for(let y=4;y<20;y+=3.4){box(out,'#d6d4cf',s*13.8,y,0,1.2,.25,8);box(out,'#a8433a',s*14.35,y+.55,0,.1,.9,8);}}
  frame=null;solid(64,-124,27,29,.75);}
 flat('#6f9a45',90,-74,20,22,.06);flat('#2f8f6a',132,-90,9,17,.14);
 for(const u of[-4,0,4])box(out,'#fff',132+u,.17,-90,.12,.02,16);
 /* quarters boundary: iron railings on brick pillars along the road, as at the MEC front; solid wall elsewhere */
 /* four gates, one for each building, same design as the MEC side gates */
 for(const[a,b,g]of[[[33,-117],[69.5,-74.6],[41.5,-107.1]],[[69.5,-74.6],[86.1,-56],[76.6,-66.7]],[[86.1,-56],[102.6,-37.5],[96.1,-44.8]],[[102.6,-37.5],[135.7,2.6],[119.8,-16.7]]])sideGate(a,b,g,false);
 wall([53,-142],[42,-133]);wall([42,-133],[33,-117]);
 /* walkways from each gate to its building */
 for(const[a,b]of[[[41.5,-107.1],[52,-116]],[[76.6,-66.7],[100,-87.5]],[[96.1,-44.8],[115,-57]],[[119.8,-16.7],[129,-25]]])path([a,b],1.6,'#b9a98a',.12);
 for(const[a,b]of[[[135.7,2.6],[149,2]],[[149,2],[150,-161]],[[150,-161],[53,-142]]])solidWall(a,b);
 path([[31.8,-118],[44.5,-103],[68,-73.5],[101,-36.5],[134,3.5]],2.6,'#b9a98a',.1);
 /* curved dirt gravel road between the lower buildings */
 
 /* tin-roofed shops along N401 and the north lane */
 const tin=['#1fa58c','#8a4f3a','#b9c0c4','#8a4f3a','#2f7fa0'];
 const shop=(x,z,w,d,r,i)=>{if(!clearShop(x,z,w+.6,d+1,r))return;box(out,'#d8d2c2',x,1.8,z,w,3.6,d,r);for(const s of[-1,1])box(out,tin[i%5],x+Math.sin(r)*s*d*.25,4.1,z+Math.cos(r)*s*d*.25,w+.6,.18,d*.56,r,s*.3);shopSolid(x,z,w+.6,d+1,r);};
 for(let i=0;i<22;i++){const x=-232+i*14.5;let k=0;while(k<n401.length-2&&x>n401[k+1][0])k++;const[a,b]=n401[k],[c,d]=n401[k+1],z=b+(d-b)*(x-a)/(c-a),r=-Math.atan2(d-b,c-a);
  if(Math.abs(x-5)>28){shop(x,z-13,11,8,r,i);if(x<-90)shop(x,z+12,10,6,r,i+2);}}
}
/* wider neighbourhood, traced from the zoomed-out satellite map */
{path([[216,114],[251,146],[330,225]],15,'#b9b6ae',.118);
 path([[-146,141],[-105,122],[-70,112]],4,'#9a8d78',.08);
 const plot=(c,x,z,w,d,y)=>{ground(c,w,d,y,x,z);solid(x,z,w,d);};
 for(const[x,z,w,d]of[[274,-378,75,45],[144,-321,80,30],[400,-340,45,55],[340,-119,36,34],[340,42,50,78],[-368,130,45,30],[50,-300,35,40]])plot('#24503f',x,z,w,d,-.13);
 for(const[x,z,w,d,c]of[[-250,-237,105,55,'#a89f84'],[-184,-344,50,55,'#aaa592'],[-330,-300,90,70,'#4f7a35'],[-300,-140,80,40,'#7fa63f'],[355,-30,80,55,'#6f9a3c'],[420,130,70,90,'#5e8c38'],[200,-260,70,50,'#79a841']])plot(c,x,z,w,d,-.17);
 const wallC=['#d8d4c8','#c9c3bd','#d9b9a4','#e8e2d6','#b9c4c8'],roofC=['#8d8a84','#9aa3a8','#2f9e8a','#8a4f3a'];
 let k=0;const home=(x,z,w,d,h)=>{box(out,wallC[k%5],x,h/2,z,w,h,d);box(out,roofC[k%4],x,h+.2,z,w+.6,.4,d+.6);for(let y=1.7;y<h-1;y+=3)for(const q of[-1,1])box(out,'#44535e',x,y,z+q*(d/2+.05),w*.8,1.2,.05);solid(x,z,w,d);k++;};
 /* building clusters seen on the map */
 for(const[x,z,n,h]of[[-9,-214,6,12],[-70,-172,3,7],[385,-237,3,18],[381,-119,3,9],[278,0,5,16],[228,-20,3,13],[251,-96,3,15],[190,-145,2,10],[240,48,4,12],[183,135,3,8],[-326,50,4,7],[-124,48,2,7],[-300,-180,4,6],[-150,185,3,6]])
  for(let i=0;i<n;i++)home(x+(i%2)*17-8,z+(i>>1)*16-8,13,12,h-(i%3)*2);
 /* shops lining the long stretches of the highway */
 for(const[a,b]of[[[-420,-36],[-270,-77]],[[-270,-77],[-240,-84]],[[80,-167],[137,-175]],[[137,-175],[274,-197]],[[274,-197],[446,-216]]]){const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
  for(let t=8;t<L-4;t+=19){const x=a[0]+dx*t/L,z=a[1]+dz*t/L;if(clearShop(x,z-17,11.6,9.6)){home(x,z-17,11,9,4+k%3);roadsideShops.push({x,z:z-17,w:11.6,d:9.6,r:0});}if((x<80||x>175)&&clearShop(x,z+17,10.6,8.6)){home(x,z+17,10,8,4);roadsideShops.push({x,z:z+17,w:10.6,d:8.6,r:0});}}}
}
/* Rahmatpur bypass junction, from the street photos */
{const CON='#a9a69d';
 const kerb=pts=>{for(let i=0;i<pts.length;i++){const[a,b]=pts[i],[c,d]=pts[(i+1)%pts.length],L=Math.hypot(c-a,d-b),r=Math.atan2(c-a,d-b);box(out,CON,(a+c)/2,.65,(b+d)/2,.6,1,L,r);
   for(let t=2;t<L-1;t+=2.4)box(out,['#e8e4da','#d9566a','#e8e4da'][(t|0)%3],a+(c-a)*t/L,.7,b+(d-b)*t/L,.66,.55,1.3,r);}};
 /* triangle island with the dark monument and its blue rosette */

 {at(-16.3,-130.1,-1.45);box(out,'#1c2226',0,4.5,0,3.6,8,.7);box(out,'#1c2226',0,8.6,0,3.7,.7,.7,0,0,.22);
  for(const s of[-1,1])[[2.9,'#e8eef0'],[2.5,'#1f6fa8'],[1.8,'#57b7d6'],[1.2,'#123f66'],[.6,'#d9c77a']].forEach(([d,c],i)=>put(out,'cyl',c,0,5.2,s*(.38+i*.02),d,.04,d,0,Math.PI/2));
  frame=null;solid(-16.3,-130.1,3,4);}
 /* long medians */

 /* green CNG autos */

 /* shop row with bright signboards, north side of N401 */
 [-62,-52,-42,-32,-21,-11,0,11,22,33].forEach((x,i)=>{const z=-137-(x+70)*.14-19,r=.13;if(!clearShop(x,z,10,10,r))return;at(x,z,r);box(out,'#cfc8b8',0,1.7,0,9.6,3.4,7);box(out,'#3a332c',0,1.4,3.52,7.6,2.6,.08);box(out,'#8d9296',0,3.6,.5,10,.2,9);
  box(out,['#1769b5','#c92f2a','#e8c22a','#1769b5'][i%4],0,4.3,4.6,8.6,1.2,.15);box(out,'#f4f4f0',0,4.3,4.7,5,.3,.05);frame=null;shopSolid(x,z,10,10,r);});
 /* petrol station canopy */
 {at(50,-186,.14);box(out,'#b9b6ae',0,.12,0,20,.1,15);for(const u of[-7,7])for(const v of[-4,4]){box(out,'#e8e4da',u,2.8,v,.5,5.4,.5);box(out,'#2f8a5a',u,1,v,.6,1.6,.6);}
  box(out,'#8e2f36',0,5.7,0,18,.6,12);box(out,'#a8434a',0,6.3,0,16,.6,9);for(const u of[-3,3])box(out,'#c92f2a',u,1,0,.9,1.8,.6);frame=null;solid(50,-186,20,15,.14);}
}
/* narrow road behind the library, from the marked satellite map */
{const p=libraryLane;for(let i=1;i<p.length;i++)path([p[i-1],p[i]],5.5,'#b9a080',.1+i*.001);}
/* Y-junction after the user's aerial photo: two green triangles and a narrow concrete median */
{const poly=(p,c,y)=>{const m=new T.Mesh(new T.ShapeGeometry(new T.Shape(p.map(([x,z])=>new T.Vector2(x,-z)))),M(c));m.rotation.x=-Math.PI/2;m.position.y=y;m.receiveShadow=true;out.add(m);},ring=(p,w,y)=>p.forEach((a,i)=>path([a,p[(i+1)%p.length]],w,'#e8e6de',y));
 poly(junctionRoad,'#b9b6ae',.19);
 for(const d of [[[-78.2,-135.5],[-75.1,-136.1]],[[-70.1,-137.1],[-66.9,-137.7]],[[-61.9,-138.7],[-58.8,-139.3]],[[-53.8,-140.3],[-50.7,-140.9]],[[-45.7,-141.8],[-42.6,-142.5]],[[-37.6,-143.4],[-34.5,-144.0]],[[-29.5,-145.0],[-26.3,-145.6]],[[-21.3,-146.6],[-18.2,-147.2]],[[-13.2,-148.2],[-10.1,-148.8]],[[-5.1,-149.7],[-2.0,-150.4]],[[3.0,-151.3],[6.1,-151.9]],[[11.1,-152.9],[14.3,-153.5]],[[19.3,-154.5],[22.4,-155.1]],[[27.4,-156.1],[30.5,-156.7]],[[35.5,-157.6],[38.6,-158.3]],[[43.6,-159.2],[46.7,-159.8]],[[51.7,-160.8],[54.9,-161.4]],[[-77.2,-130.2],[-74.0,-130.8]],[[-69.0,-131.8],[-65.9,-132.4]],[[-60.9,-133.4],[-57.8,-134.0]],[[-52.8,-135.0],[-49.7,-135.6]],[[-44.7,-136.5],[-41.5,-137.1]],[[-36.5,-138.1],[-33.4,-138.7]],[[-28.4,-139.7],[-25.3,-140.3]],[[-20.3,-141.3],[-17.2,-141.9]],[[-12.2,-142.9],[-9.1,-143.5]],[[-4.1,-144.4],[-0.9,-145.0]],[[4.1,-146.0],[7.2,-146.6]],[[12.2,-147.6],[15.3,-148.2]],[[20.3,-149.2],[23.4,-149.8]],[[28.4,-150.8],[31.5,-151.4]],[[36.5,-152.3],[39.7,-152.9]],[[44.7,-153.9],[47.8,-154.5]],[[52.8,-155.5],[55.9,-156.1]]])path(d,.3,'#f0eee6',.2);
 for(const p of[[[0.6,-122.0],[-34.1,-130.4],[-13.8,-136.5]],[[30.6,-121.7],[21.4,-133.9],[38.9,-138.4]]]){poly(p,'#5c9438',.215);ring(p,.7,.22);}
 poly([[29.2,-103.8],[27.2,-104.2],[17.7,-115.3],[17.6,-117.3],[19.7,-116.9],[29.2,-105.8]],'#d9d5c8',.215);ring([[29.2,-103.8],[27.2,-104.2],[17.7,-115.3],[17.6,-117.3],[19.7,-116.9],[29.2,-105.8]],.35,.22);}
/* surrounding town, fields and pond */
const pondAt=(x,z)=>Math.hypot((x-50)/34,(z-145)/28);
const paddy=(x,z)=>z>185&&Math.abs(x)<150;
for(let i=0;i<4;i++)for(let j=0;j<3;j++)ground(['#7fb83a','#93c747','#6aa534'][(i+j*2)%3],70,28,-.2+i*.001,-108+i*73,202+j*31);
const clear=(x,z,p)=>!paddy(x,z)&&!inside(x,z)&&free(x,z,p)&&!onLine(x,z,p)&&pondAt(x,z)>1.2&&!edge.some(([a,b])=>Math.hypot(x-a,z-b)<p+6);
for(let i=0,n=0;i<1500&&n<200;i++){const x=rnd()*520-260,z=rnd()*520-280,w=6+rnd()*9,h=3+rnd()*(rnd()<.2?13:6),d=6+rnd()*8;if(!clear(x,z,9)||(x>45&&x<165&&z>-172&&z<12)||(z>60&&rnd()<.6))continue;n++;const c=['#d8d4c8','#b9c4c8','#d9b9a4','#cfd8c4','#e8e2d6'][rnd()*5|0];box(out,c,x,h/2,z,w,h,d);box(out,['#8d8a84','#9aa3a8','#2f9e8a','#8a4f3a'][rnd()*4|0],x,h+.2,z,w+.5,.4,d+.5);for(let y=1.6;y<h-1;y+=3)box(out,'#44535e',x,y,z+d/2+.05,w*.8,1.2,.05);solid(x,z,w,d);}
const pond=ground('#2f6e35',68,56,-.14,50,145);
for(let i=0,n=0;i<2500&&n<750;i++){const x=rnd()*520-260,z=rnd()*520-280;if(!clear(x,z,4))continue;n++;rnd()<.3?palm(x,z,.8+rnd()*.5):tree(x,z,.8+rnd()*.6);}

/* classroom */
await ldStep(84,'Building classroom & corridor');
const C=cls;
box(C,'#d9d5cb',0,-.1,0,22,.2,16);
for(let x=-11;x<=11;x+=1.1)box(C,'#aaa69c',x,.005,0,.02,.01,16);
for(let z=-8;z<=8;z+=1.1)box(C,'#aaa69c',0,.005,z,22,.01,.02);
box(C,'#ebe5d5',0,2.5,-8.15,22,5,.3);box(C,'#ebe5d5',-11.15,2.5,0,.3,5,16);box(C,'#ebe5d5',11.15,2.5,0,.3,5,16);
for(let i=0;i<6;i++){const x=-9+i*3.6;box(C,'#cfe6f5',x,2.5,-7.98,2,2.2,.04);for(const dx of[-1,0,1])box(C,'#1f2426',x+dx,2.5,-7.93,.09,2.3,.06);for(let y=1.4;y<=3.6;y+=.55)box(C,'#1f2426',x,y,-7.92,2.1,.04,.04);box(C,'#e2dccb',x+1.8,2.5,-7.8,.6,5,.45);}
for(const z of[-1.9,1.9]){box(C,'#9aa0a6',-10.96,2.3,z,.06,1.9,3.6);{const m=new T.Mesh(new T.BoxGeometry(.05,1.74,3.44),new T.MeshBasicMaterial({color:'#f4f6f6',toneMapped:false}));m.position.set(-10.92,2.3,z);C.add(m);}box(C,'#8d939a',-10.86,1.33,z,.14,.05,3.2);box(C,'#1f2426',-10.84,1.39,z-.6,.05,.05,.28);box(C,'#b6351f',-10.84,1.39,z-.2,.05,.05,.28);}box(C,'#c99b3f',-8.6,.55,0,.9,1.1,1.8);
function chair(x,z){const W='#9a5a28',I='#1c1c1e';for(const a of[-.27,.27])for(const b of[-.27,.27])box(C,I,x+a,.27,z+b,.05,.54,.05);box(C,W,x,.56,z,.62,.06,.62);for(const b of[-.28,.28])box(C,I,x+.3,.88,z+b,.05,.66,.05);for(const y of[.9,1.02,1.14])box(C,W,x+.3,y,z,.05,.09,.62);box(C,W,x-.22,.82,z+.42,.68,.05,.3);box(C,I,x-.1,.7,z+.37,.04,.24,.04);}
for(let i=0;i<8;i++)for(let j=0;j<7;j++)chair(-5.8+i*1.9,-5.8+j*1.9);
box(C,'#222',0,4.7,-7.7,3,.14,.14);

/* corridor */
const K=cor;
box(K,'#c8beaa',0,-.1,0,4.6,.2,40);
for(let z=-20;z<=20;z+=1.15)box(K,'#8e8676',0,.005,z,4.6,.01,.025);
for(let x=-2.3;x<=2.3;x+=1.15)box(K,'#8e8676',x,.006,0,.025,.01,40);
box(K,'#eeebe3',0,3.7,0,4.9,.2,40);box(K,'#eeebe3',2.45,1.85,0,.3,3.7,40);box(K,'#e6e2d8',0,1.85,-20.1,4.6,3.7,.2);
for(let z=-16;z<=16;z+=6.4){box(K,'#5a3520',2.27,1.35,z,.06,2.7,1.2);box(K,'#7b4a2c',2.23,1.3,z,.04,2.5,.95);box(K,'#c9c9c9',2.19,1.3,z-.3,.05,.06,.18);for(let y=2.85;y<3.3;y+=.12)box(K,'#5a3520',2.27,y,z,.08,.05,1.2);
 box(K,'#283238',2.27,1.8,z+2.6,.06,1.7,2);for(let dz=-1;dz<=1;dz+=.5)box(K,'#3b2417',2.22,1.8,z+2.6+dz,.06,1.75,.08);}
for(let z=-19;z<=20;z+=4){box(K,'#e8e4da',-2.3,1.85,z,.45,3.7,.45);box(K,'#e8e4da',0,3.4,z,4.6,.4,.3);put(K,'ball','#fff4cf',0,3.55,z+2,.45,.2,.45);
 box(K,'#e8e4da',-2.35,.12,z+2,.25,.24,3.6);box(K,'#e8e4da',-2.35,1.05,z+2,.3,.2,3.6);for(let dz=-1.5;dz<=1.5;dz+=1)box(K,'#e8e4da',-2.35,.6,z+2+dz,.22,.8,.35);box(K,'#b9bec2',-2.35,.62,z+2,.07,.07,3.6);box(K,'#b9bec2',-2.35,1.3,z+2,.1,.1,3.6);}
box(K,'#a8404a',-4.6,1.5,-6,.6,8,3);for(let i=0;i<180;i++)rnd();

/* build instances */
await ldStep(90,'Finalizing geometry');
for(const{sc,g,c,l}of bins.values()){const m=new T.InstancedMesh(geo[g],M(c),l.length);l.forEach((x,i)=>m.setMatrixAt(i,x));m.computeBoundingSphere();m.castShadow=m.receiveShadow=true;sc.add(m);}

/* light and time of day */
const hemi=new T.HemisphereLight(0xffffff,0x556644,1.6),sun=new T.DirectionalLight(0xffffff,2);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.3;
Object.assign(sun.shadow.camera,{left:-125,right:125,top:125,bottom:-125,far:600});
out.add(hemi,sun);
for(const s of[cls,cor]){s.add(new T.HemisphereLight(0xfff8ec,0x776655,2));const d=new T.DirectionalLight(0xffffff,.8);d.position.set(-4,6,5);s.add(d);s.background=new T.Color('#cfe0ea');}
out.background=new T.Color();out.fog=new T.Fog(0,500,1400);
const col=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),T.MathUtils.clamp(t,0,1));
function setTime(h){
  const day=T.MathUtils.clamp(Math.sin((h-5.6)/12.6*Math.PI),0,1),night=T.MathUtils.clamp((h-17.3)/1.6,0,1);
  const low=1-Math.min(1,day*1.8);
  const sky=col('#8fc3f0','#f0a36b',low).lerp(new T.Color('#0b1430'),night);
  out.background.copy(sky);out.fog.color.copy(sky);
  const a=(h-6)/12*Math.PI;sun.position.set(Math.cos(a)*180,30+Math.max(0,Math.sin(a))*170,110);
  sun.color.copy(col('#fff6e8','#ff9a50',low).lerp(new T.Color('#8fa8ff'),night));
  sun.intensity=T.MathUtils.lerp(.7+day*1.6,.35,night);hemi.intensity=T.MathUtils.lerp(1.7,.45,night);
  facadeMats.forEach(m=>m.emissiveIntensity=night*.95);
  R.shadowMap.needsUpdate=true;
}
const slider=document.getElementById('time');slider.oninput=()=>setTime(+slider.value);setTime(+slider.value);

/* views */
const M3=(px,py,y)=>{const[x,z]=P(px,py);return[x,y,z];};
const V={'Top view':[out,[0.54,330,0.12],[-0.6,0,1.1]],'Bypass':[out,[-50,13,-146],[30,3,-137],66],'Area':[out,[0,400,260],[0,0,-70]],'Junction':[out,[105,85,-55],[15,0,-135],66],'Quarters':[out,[45,75,25],[115,4,-70],66],'Admin garden':[out,[82.0,27,-54.7],[69.9,1,-31.9],62],'Aerial':[out,[105,100,128],[-6,0,-4]],'Back view':[out,M3(-400,650,105),M3(320,620,0)],'Map':[out,[0,285,3],[0,0,2]],'Bird tree':[out,[65.89,6.2,-57.92],[59.09,2.1,-52.02]],'Rear view':[out,M3(30,-150,62),M3(370,275,2),66],'Side gates':[out,[116,58,-147],[40,0,-81],70],'Steel gate':[out,[90.8,3.2,-42.3],[80.6,2.6,-33.4],66],'Gate':[out,M3(905,268,8),M3(760,398,4.6)],'CSE Building':[out,[21.1,17,-35.8],[-3.6,6.5,-52.8],66],'Admin–CSE path':[out,M3(660,450,20),M3(540,340,4),70],'Admin':[out,M3(835,360,22),M3(690,480,7)],'Library':[out,M3(372,525,24),M3(130,470,6)],'Courtyard':[out,M3(300,760,16),M3(360,350,7)],'Civil Building':[out,[34,16,-11],[14,7.5,8],70],'EEE Building':[out,[71.8,15,-5.1],[81.1,6.5,26.3],68],'Taramon Bibi Hall':[out,[-72,34,-48],[-27,7,-92]],'Amar Ekushey Hall':[out,[-15.0, 20, 6.5],[-5.1, 7, 72.5]],'Men’s Halls':[out,M3(330,600,85),M3(330,900,0)],'Muktijoddha Hall':[out,[-22,40,66],[-57,5,46]],'Mosque':[out,M3(590,745,32),M3(655,875,2)],'Fountain':[out,M3(660,688,8),M3(695,625,2.5)],'Shaheed Minar':[out,M3(500,345,13),M3(590,412,3)],'Classroom':[cls,[8,4.2,6.5],[-2,.8,-2]],'Corridor':[cor,[0,1.9,15],[-.1,1.6,0]]};
let scene=out,fly=null,mode='orbit',ft=0,yaw=0,pitch=0;const keys={};
const views=document.getElementById('views'),pad=document.getElementById('pad'),hint=document.getElementById('hint'),btT=document.getElementById('tour'),btW=document.getElementById('walk');
const stick=document.getElementById('stick'),knob=stick.firstElementChild,runB=document.getElementById('run'),tourbar=document.getElementById('tourbar');
function setMode(m){mode=m;ctl.enabled=m=='orbit';stick.hidden=runB.hidden=jumpB.hidden=m!='walk';jumpY=jumpVel=land=0;tourbar.hidden=m!='tour';views.hidden=m!='orbit';
  document.getElementById('film').hidden=m!='drone';for(const id of['ui','side','top'])document.getElementById(id).style.visibility=m=='drone'?'hidden':'';
  out.traverse(o=>{if(o.isSprite)o.visible=m!='drone'&&document.getElementById('names').classList.contains('on');});
  if(m!='orbit'){about.hidden=true;info.classList.remove('on');}
  if(m!='orbit'){const q=document.getElementById('more');q.hidden=true;views.lastElementChild.classList.remove('on');}
  btT.classList.toggle('on',m=='tour');btW.classList.toggle('on',m=='walk');resetInput();
  hint.textContent=m=='walk'?'Joystick or WASD to walk · drag to look · Shift to run':m=='tour'?'Guided tour · press Tour again to stop':'Drag to turn · pinch to zoom';}
function go(name,instant){
  const[s,p,t]=V[name];const jump=instant||s!==scene;scene=s;R.shadowMap.needsUpdate=true;setMode('orbit');
  cam.fov=cam.aspect<.8?(V[name][3]||(s==out?66:50)):50;cam.updateProjectionMatrix();
  ctl.maxDistance=s==out?700:s==cls?11:14;ctl.minDistance=s==out?6:1;
  const E=new T.Vector3(...p),Q=new T.Vector3(...t);
  if(cam.aspect<.8&&(name=='Aerial'||name=='Map'))E.multiplyScalar(name=='Map'?1.3:1.6);
  if(jump){cam.position.copy(E);ctl.target.copy(Q);fly=null;}else fly={P:E,Q};
  viewB.forEach(b=>b.classList.toggle('on',b.textContent==name));
  const sel=[...views.children].find(b=>b.textContent==name);if(sel&&views.scrollWidth>views.clientWidth)views.scrollTo({left:sel.offsetLeft-views.offsetLeft-(views.clientWidth-sel.offsetWidth)/2});
  const panel=document.getElementById('more');if(panel&&!panel.hidden){panel.hidden=true;views.lastElementChild.classList.remove('on');}
}
const timeB=[...document.querySelectorAll('#times button')];
timeB.forEach(b=>b.onclick=()=>{slider.value=b.dataset.h;setTime(+b.dataset.h);timeB.forEach(q=>q.classList.toggle('on',q===b));});
const namesB=document.getElementById('names'),about=document.getElementById('about'),info=document.getElementById('info');
namesB.onclick=()=>{const v=namesB.classList.toggle('on');out.traverse(o=>{if(o.isSprite)o.visible=v;});};
info.onclick=()=>{about.hidden=!about.hidden;info.classList.toggle('on',!about.hidden);};
const MAIN=['Admin','EEE Building','Civil Building','CSE Building','Amar Ekushey Hall','Muktijoddha Hall','Taramon Bibi Hall','Library','Mosque'];
const more=document.getElementById('more'),viewB=[],button=(text,row,fn)=>{const b=document.createElement('button');b.textContent=text;b.onclick=fn;row.append(b);return b;};
for(const n of MAIN)viewB.push(button(n,views,()=>go(n)));
const otherB=button('Other views',views,()=>{more.hidden=!more.hidden;otherB.classList.toggle('on',!more.hidden);});
for(const n in V)if(!MAIN.includes(n))viewB.push(button(n,more,()=>go(n)));
/* ---------- walk ---------- */
const joy={x:0,y:0,id:null},vel={x:0,z:0};let running=false,lookY=0,lookP=0,bob=0,drag=null,nearT=0;
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
function resetInput(){for(const k in keys)keys[k]=0;joy.x=joy.y=0;joy.id=null;drag=null;vel.x=vel.z=0;knob.style.transform='';running=false;runB.classList.remove('on');}
const stickMove=e=>{const r=stick.getBoundingClientRect(),R0=r.width/2,travel=Math.max(20,R0-(knob.offsetWidth||56)/2);let x=(e.clientX-r.left-R0)/(R0*.7),y=(e.clientY-r.top-R0)/(R0*.7);const L=Math.hypot(x,y);if(L>1){x/=L;y/=L;}joy.x=x;joy.y=y;knob.style.transform=`translate(${x*travel}px,${y*travel}px)`;};
stick.onpointerdown=e=>{e.preventDefault();e.stopPropagation();if(joy.id!==null)return;joy.id=e.pointerId;try{stick.setPointerCapture(e.pointerId);}catch{}stickMove(e);};
stick.onpointermove=e=>{if(e.pointerId===joy.id){e.preventDefault();stickMove(e);}};
stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{if(e.pointerId!==joy.id)return;joy.x=joy.y=0;joy.id=null;knob.style.transform='';};
stick.oncontextmenu=runB.oncontextmenu=e=>e.preventDefault();
runB.addEventListener('pointerdown',e=>e.stopPropagation());
runB.onclick=()=>{running=runB.classList.toggle('on');};
const GRAVITY=18,groundY=1.7;let jumpY=0,jumpVel=0,land=0;
const jump=()=>{if(mode=='walk'&&jumpY==0&&jumpVel==0)jumpVel=6;};
const jumpB=document.getElementById('jump');jumpB.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();jump();});
addEventListener('keyup',e=>{if(e.code=='Space'&&mode=='walk')e.preventDefault();});
addEventListener('keydown',e=>{if(e.code=='Space'&&mode=='walk'){e.preventDefault();if(!e.repeat)jump();}});
const km={w:'f',s:'b',a:'l',d:'r',arrowup:'f',arrowdown:'b',arrowleft:'l',arrowright:'r',shift:'run'};
const keyName=e=>km[e.key.toLowerCase()];
addEventListener('keydown',e=>{const k=keyName(e);if(k){keys[k]=1;if(mode=='walk')e.preventDefault();}});
addEventListener('keyup',e=>{const k=keyName(e);if(k)keys[k]=0;});
addEventListener('blur',()=>{for(const k in keys)keys[k]=0;});
R.domElement.addEventListener('pointerdown',e=>{if(e.pointerId===joy.id)return;if(mode=='walk'&&!drag)drag=[e.pointerId,e.clientX,e.clientY];fly=null;});
addEventListener('pointermove',e=>{if(mode!='walk'||!drag||e.pointerId===joy.id||e.pointerId!=drag[0])return;yaw-=(e.clientX-drag[1])*.0052;pitch=T.MathUtils.clamp(pitch-(e.clientY-drag[2])*.0042,-1,1);drag=[e.pointerId,e.clientX,e.clientY];});
const endDrag=e=>{if(drag&&e.pointerId==drag[0])drag=null;};addEventListener('pointerup',endDrag);addEventListener('pointercancel',endDrag);
const gateShut=(x,z)=>{return false;const dx=x-gate.x,dz=z-gate.z,u=dx*gate.ex+dz*gate.ez,v=dx*gate.nx+dz*gate.nz;return Math.abs(v)<.8&&((u>-13.3&&u<-4.5)||(u>4.4&&u<13.3));};
const autoShut=(x,z)=>autoGates.some(a=>a.open<.8&&Math.abs((x-a.x)*a.ux+(z-a.z)*a.uz)<a.half&&Math.abs((x-a.x)*-a.uz+(z-a.z)*a.ux)<.7);
const canStand=(x,z)=>!(scene==out&&autoShut(x,z))&&!(scene==out&&gateShut(x,z))&&scene.userData.ob?Math.abs(x)<scene.userData.b[0]-.4&&Math.abs(z)<scene.userData.b[1]-.4&&!scene.userData.ob.some(([a,b,w,d])=>Math.abs(x-a)<w+.3&&Math.abs(z-b)<d+.3)&&(!scene.userData.hf||scene.userData.hf(x,z)!=null):scene==cor?x>-2&&x<1.9&&Math.abs(z)<19.4:scene==cls?Math.abs(x)<10.4&&Math.abs(z)<7.2:free(x,z,.6)&&!trunks.some(([a,b])=>Math.abs(x-a)<.6&&Math.hypot(x-a,z-b)<.6)&&Math.abs(x)<600&&Math.abs(z)<600;
/* a spot on the walkway near what is on screen, preferably on the side the camera is on */
function startSpot(tx,tz){const a0=Math.atan2(cam.position.x-tx,cam.position.z-tz);
  for(const[span,path_]of[[13,true],[13,false],[36,true],[36,false]])for(const r of[24,30,18,36,44,12,54,66])for(let i=0;i<span;i++){const a=a0+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/18,x=tx+Math.sin(a)*r,z=tz+Math.cos(a)*r;
    if(inside(x,z)&&free(x,z,1.2)&&(!path_||onWalk(x,z,0))&&[.12,.24,.36,.48].every(f=>free(x+(tx-x)*f,z+(tz-z)*f,.5)))return[x,z];}
  return[70,-35];}
function startWalk(){
  if(scene==cor){cam.position.set(0,1.7,16);yaw=0;}else if(scene==cls){cam.position.set(9.5,1.7,6.5);yaw=.9;}
  else{const tx=ctl.target.x,tz=ctl.target.z,[x,z]=startSpot(tx,tz);cam.position.set(x,1.7,z);yaw=Math.atan2(x-tx,z-tz);}
  pitch=.06;lookY=yaw;lookP=pitch;bob=0;fly=null;setMode('walk');
  cam.fov=cam.aspect<.8?72:60;cam.updateProjectionMatrix();viewB.forEach(b=>b.classList.remove('on'));}
btW.onclick=()=>{if(mode=='walk'){go('Aerial');return;}startWalk();};
const PLACES=[['Central Mosque',664,880],['Civil Building',455,570],['EEE Building',760,760],['Library',125,470],['CSE Building',440,280],['Admin',672,495],['Amar Ekushey Hall',392,920],['Muktijoddha Hall',140,760],['Taramon Bibi Hall',280,165],['Shaheed Minar',570,416],['Fountain',695,625],['Main gate',760,400]].map(([n,u,v])=>[n,...P(u,v)]);
function walkStep(dt){
  let f=(keys.f|0)-(keys.b|0)-joy.y,s=(keys.r|0)-(keys.l|0)+joy.x;const L=Math.hypot(f,s);if(L>1){f/=L;s/=L;}
  const max=(scene==out?((running||keys.run)?6:2.4):2.6),k=1-Math.exp(-dt*9);
  const sn=Math.sin(lookY),cs=Math.cos(lookY);
  vel.x+=((-sn*f+cs*s)*max-vel.x)*k;vel.z+=((-cs*f-sn*s)*max-vel.z)*k;
  const x=cam.position.x+vel.x*dt,z=cam.position.z+vel.z*dt,stuck=!canStand(cam.position.x,cam.position.z);
  if(stuck||canStand(x,cam.position.z))cam.position.x=x;else vel.x=0;
  if(stuck||canStand(cam.position.x,z))cam.position.z=z;else vel.z=0;
  const speed=Math.hypot(vel.x,vel.z);bob+=speed*dt*1.9;
  cam.position.y=1.7+(calm?0:Math.sin(bob)*.035*Math.min(1,speed/4));
  const q=1-Math.exp(-dt*18);lookY+=(yaw-lookY)*q;lookP+=(pitch-lookP)*q;cam.rotation.set(lookP,lookY,0,'YXZ');
  if((nearT-=dt)<0&&scene==out){nearT=.3;let best=null,d=34;for(const[n,a,b]of PLACES.map(([n,a,b])=>MAIN.includes(n)?[n,V[n][2][0],V[n][2][2]]:[n,a,b])){const e=Math.hypot(cam.position.x-a,cam.position.z-b)+(MAIN.includes(n)?0:12);if(e<d){d=e;best=n;}}
    hint.textContent=best?'Near: '+best:'Joystick or WASD to walk · drag to look · Shift to run';}
}

/* ---------- tour: glide between the main buildings, pausing at each ---------- */
const tName=document.getElementById('tName'),tPause=document.getElementById('tPause');
const DWELL=4.5,DRIFT=.16,ease=t=>t*t*t*(t*(t*6-15)+10);
let tour=null;
/* a camera pose stored as look-at point + distance, tilt and heading, so moves swing round smoothly */
const pose=(E,Q,fov)=>{const q=new T.Spherical().setFromVector3(E.clone().sub(Q));return{Q:Q.clone(),r:q.radius,phi:q.phi,th:q.theta,fov};};
const stopPose=i=>{const v=V[MAIN[i]];return pose(new T.Vector3(...v[1]),new T.Vector3(...v[2]),cam.aspect<.8?(v[3]||66):50);};
function leg(i){const a=tour.now,b=stopPose(i),dist=a.Q.distanceTo(b.Q);
  const turn=Math.atan2(Math.sin(b.th-a.th),Math.cos(b.th-a.th));
  Object.assign(tour,{i,a,b,turn,t:0,dwell:false,dur:T.MathUtils.clamp(4.5+dist/18+Math.abs(turn)*.6,5.5,12),lift:Math.min(75,32+dist*.4)});
  tName.textContent=MAIN[i];}
function place(o){tour.now=o;cam.position.setFromSphericalCoords(o.r,o.phi,o.th).add(o.Q);ctl.target.copy(o.Q);cam.lookAt(o.Q);
  if(Math.abs(cam.fov-o.fov)>.01){cam.fov=o.fov;cam.updateProjectionMatrix();}}
function tourStep(dt){
  const{a,b}=tour;if(!tour.paused)tour.t+=dt;
  if(tour.dwell){const k=Math.min(1,tour.t/DWELL);place({...b,th:b.th+DRIFT*ease(k)});if(k>=1)leg((tour.i+1)%MAIN.length);return;}
  const k=Math.min(1,tour.t/tour.dur),e=ease(k),up=Math.sin(Math.PI*e),L=T.MathUtils.lerp;
  place({Q:a.Q.clone().lerp(b.Q,e),r:L(a.r,b.r,e)+tour.lift*up,phi:L(L(a.phi,b.phi,e),.62,up),th:a.th+tour.turn*e,fov:L(a.fov,b.fov,e)});
  if(k>=1){tour.dwell=true;tour.t=0;}
}
const pauseLabel=()=>{tPause.textContent=tour.paused?'▶︎':'❚❚';tPause.setAttribute('aria-label',tour.paused?'Resume tour':'Pause tour');};
btT.onclick=()=>{
  if(mode=='tour'){setMode('orbit');return;}
  if(scene!=out||mode=='walk'){go('Aerial',true);}
  fly=null;setMode('tour');viewB.forEach(b=>b.classList.remove('on'));
  tour={paused:false,now:pose(cam.position,ctl.target,cam.fov)};leg(0);pauseLabel();};
const skip=d=>{leg((tour.i+d+MAIN.length)%MAIN.length);tour.paused=false;pauseLabel();};
document.getElementById('tPrev').onclick=()=>skip(-1);
document.getElementById('tNext').onclick=()=>skip(1);
tPause.onclick=()=>{tour.paused=!tour.paused;pauseLabel();};
/* ---------- drone intro: a series of filmed shots with title cards ---------- */
/* each shot: seconds, camera points (curved through the middle one), look-at from and to, title, subtitle */
const SHOTS=[
 [7,[[-60,330,330],[30,210,230],[90,120,130]],[0,0,-30],[0,0,-35],'Mymensingh Engineering College','ময়মনসিংহ ইঞ্জিনিয়ারিং কলেজ'],
 [7,[[-75,62,-100],[-25,80,-55],[55,70,-62]],[5,0,-135],[20,0,-130],'Rahmatpur Bypass','The junction on the campus doorstep'],
 [7,[[70,66,-172],[80,54,-146],[92,42,-124]],[118,6,-66],[124,6,-48],'Teachers & Staff Quarters','Across the road from campus'],
 [6.5,[[104,19,-68],[91,11,-54],[81,10,-45]],[62,7,-24],[55,11,-18],'Main Gate','Welcome to MEC'],
 [7,[[95,44,-5],[52,58,44],[-4,52,34]],[45,6,-22],[20,6,-12],'Academic Buildings','Admin · EEE · Civil · CSE · Library'],
 [6.5,[[-35,82,-35],[10,80,-10],[62,52,-4]],[-35,0,62],[52,0,66],'Halls & Mosque','Amar Ekushey · Muktijoddha · Central Mosque'],
 [7,[[-40,60,120],[-10,110,150],[0,165,185]],[-5,0,0],[0,0,-10],'MEC','Tap to explore the campus']
];
const film=document.getElementById('film'),fadeEl=document.getElementById('fade'),prog=document.getElementById('prog'),card=document.getElementById('card');
const TOTAL=SHOTS.reduce((a,q)=>a+q[0],0),V3=a=>new T.Vector3(...a);
const drone={i:0,t:0,done:0,bank:0,path:null,lookPath:null};
const _dtA=new T.Vector3(),_dtB=new T.Vector3();
function droneShot(i){
  drone.i=i;drone.t=0;const q=SHOTS[i];
  drone.path=new T.CatmullRomCurve3(q[1].map(V3),false,'centripetal',.5);
  const mid=V3(q[2]).lerp(V3(q[3]),.5);mid.y+=1.5;
  drone.lookPath=new T.CatmullRomCurve3([V3(q[2]),mid,V3(q[3])],false,'centripetal',.5);
  document.getElementById('cTitle').textContent=q[4];document.getElementById('cSub').textContent=q[5];
}
function droneStep(dt){
  drone.t+=dt;let q=SHOTS[drone.i];
  if(drone.t>=q[0]){if(drone.i==SHOTS.length-1){endDrone();return;}drone.done+=q[0];droneShot(drone.i+1);q=SHOTS[drone.i];}
  const k=Math.min(1,drone.t/q[0]),e=k*.35+ease(k)*.65,tg=drone.lookPath.getPoint(e),upright=cam.aspect<.8;
  cam.position.copy(drone.path.getPoint(e));
  if(upright&&drone.i!=3)cam.position.sub(tg).multiplyScalar(1.12).add(tg);
  /* smooth curvature-based camera bank/roll for cinematic aerial turns */
  const e0=Math.max(0,e-.04),e1=Math.min(1,e+.04);
  drone.path.getTangent(e0,_dtA);drone.path.getTangent(e1,_dtB);
  const crossY=(_dtA.x*_dtB.z-_dtA.z*_dtB.x)*8;
  const targetBank=calm?0:T.MathUtils.clamp(crossY,-.11,.11)*Math.sin(Math.PI*k);
  drone.bank+=(targetBank-drone.bank)*(1-Math.exp(-Math.max(dt,.016)*4.5));
  cam.lookAt(tg);cam.rotateZ(drone.bank);ctl.target.copy(tg);
  const fov=(upright?66:46)-Math.sin(Math.PI*e)*2.5;
  if(Math.abs(cam.fov-fov)>.05){cam.fov=fov;cam.updateProjectionMatrix();}
  fadeEl.style.opacity=Math.max(0,1-drone.t/.7,(drone.t-q[0]+.6)/.6);
  const a=T.MathUtils.clamp(Math.min((drone.t-.6)/.8,(q[0]-.5-drone.t)/.6),0,1);card.style.opacity=a;card.style.transform=`translateY(${(1-a)*14}px)`;
  prog.style.width=((drone.done+drone.t)/TOTAL*100)+'%';
}
function startDrone(){scene=out;R.shadowMap.needsUpdate=true;fly=null;setMode('drone');viewB.forEach(b=>b.classList.remove('on'));drone.done=0;drone.bank=0;droneShot(0);droneStep(0);}
function endDrone(){drone.bank=0;go('Aerial',true);}
document.getElementById('drone').onclick=startDrone;
document.getElementById('skip').onclick=endDrone;
film.addEventListener('click',e=>{if(e.target.id!='skip'&&drone.i==SHOTS.length-1)endDrone();});
addEventListener('keydown',e=>{if(e.key=='Escape'&&mode=='drone')endDrone();});
addEventListener('resize',()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();R.setPixelRatio(Math.min(devicePixelRatio,prCap));R.setSize(innerWidth,innerHeight);});
const clock=new T.Clock();
let pausedByTab=document.hidden,lostCtx=false;
const renderLoop=()=>{
  const dt=Math.min(clock.getDelta(),.05);
  if(mode=='walk')walkStep(dt);
  else if(mode=='tour')tourStep(dt);
  else if(mode=='drone')droneStep(dt);
  else{
    if(fly){const k=1-Math.pow(.02,dt);cam.position.lerp(fly.P,k);ctl.target.lerp(fly.Q,k);if(cam.position.distanceTo(fly.P)<.3)fly=null;}
    ctl.update();
  }
  upgrade(dt);
  draw();
  bootFrame(R);
};
const syncLoop=()=>{if(!pausedByTab&&!lostCtx){clock.getDelta();R.setAnimationLoop(renderLoop);}else R.setAnimationLoop(null);};
document.addEventListener('visibilitychange',()=>{pausedByTab=document.hidden;syncLoop();});
watchContext(R.domElement,{onLost:()=>{lostCtx=true;syncLoop();},onRestored:()=>{lostCtx=false;R.shadowMap.needsUpdate=true;syncLoop();}});
go('Aerial',true);
syncLoop();
/* ===== open-world upgrade ===== */
await ldStep(94,'Setting up lighting, sky & weather');
{const V3_=T.Vector3,coarse=isCoarse,cl=T.MathUtils.clamp;
R.toneMapping=T.ACESFilmicToneMapping;
const uT={value:0},uWind={value:1},uWet={value:0},uSnow={value:0},uSky={value:new T.Color()},uHD={value:0},blank=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1),uTex=[0,1,2,3].map(()=>({value:blank}));blank.needsUpdate=true;
function surface(m,wind,kind=0){m.onBeforeCompile=s=>{s.uniforms.uT=uT;s.uniforms.uWind=uWind;s.uniforms.uWet=uWet;s.uniforms.uSnow=uSnow;s.uniforms.uSky=uSky;s.uniforms.uHD=uHD;const hsl=m.color.getHSL({});s.uniforms.tHD=uTex[kind||(hsl.h>.18&&hsl.h<.45&&hsl.s>.2?3:0)];
s.vertexShader='varying vec3 vW;uniform float uT,uWind;\n'+s.vertexShader.replace('#include <project_vertex>',`vec4 wp=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp=instanceMatrix*wp;
#endif
wp=modelMatrix*wp;vW=wp.xyz;
${wind?'wp.x+=sin(uT*1.6+wp.z*.3)*.12*uWind;wp.z+=cos(uT*1.3+wp.x*.3)*.08*uWind;':''}
vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;`);
s.fragmentShader=`uniform float uT,uHD;uniform sampler2D tHD;uniform float uWet,uSnow;uniform vec3 uSky;varying vec3 vW;float h3(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float r=0.;for(int k=0;k<8;k++){vec3 o=vec3(k&1,(k>>1)&1,(k>>2)&1),w=mix(1.-f,f,o);r+=h3(i+o)*w.x*w.y*w.z;}return r;}\n`+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=.8+.24*vn(vW*.45)+.16*vn(vW*5.);\nif(uHD>0.){vec3 nn=abs(normalize(cross(dFdx(vW),dFdy(vW))));vec2 uv=nn.y>.7?vW.xz/3.:vec2(nn.x>nn.z?vW.z:vW.x,vW.y)/2.2;float t=texture2D(tHD,uv).r,t2=texture2D(tHD,uv*.27).r;diffuseColor.rgb*=clamp(1.+(t-.5)*1.8+(t2-.5)*.9,.45,1.55);}'+`\nif(vW.y<.5){float wet=clamp(uWet,0.,1.35);float puddle=smoothstep(.3,.72,vn(vW*.55+vec3(0.,0.,uT*.08*step(.05,wet))));float ripple=sin(length(fract(vW.xz*.35)-.5)*28.-uT*7.)*.04*step(.05,wet)*puddle;diffuseColor.rgb*=1.-.38*min(wet,1.);diffuseColor.rgb=mix(diffuseColor.rgb,uSky*(1.12+ripple),clamp(wet*puddle*.58,0.,.72));float frost=smoothstep(.25,.78,vn(vW*.4))*uSnow;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.93,.98),frost*.42);}\n${kind==1?'{float row=floor(vW.y/.22),u=(vW.x+vW.z)/.55+mod(row,2.)*.5;float m=max(step(fract(vW.y/.22),.12),step(fract(u),.06));float fade=1.-smoothstep(.04,.16,fwidth(vW.y));diffuseColor.rgb=mix(diffuseColor.rgb*(1.+(h3(vec3(floor(u),row,1.))-.5)*.35*fade),vec3(.62,.58,.52),m*fade*.8);}':''}${kind==2?'{float fade=1.-smoothstep(.03,.2,fwidth(vW.x));diffuseColor.rgb*=1.+(h3(floor(vW*14.))-.5)*.5*fade;}':''}`);};
m.customProgramCacheKey=()=>'s'+!!wind+kind;m.needsUpdate=true;return m;}
Object.entries(mats).forEach(([c,m])=>surface(m,false,['#b4482f','#6e4438','#8d5a48'].includes(c)?1:['#77746e','#c4bcae'].includes(c)?2:0));facadeMats.forEach(m=>surface(m));
out.children.forEach(o=>{if(o.isInstancedMesh&&(o.geometry==geo.ball||o.geometry==geo.leaf)&&['2f6b2c','3d7f33','4a8c35','245c2e','2f7a36','3b7a2e','3f7d34'].includes(o.material.color.getHexString()))o.material=surface(o.material.clone(),true);});

/* people: jointed, feet stay on the ground */
const G=new T.BoxGeometry(1,1,1),S=new T.SphereGeometry(.5,12,10),C=new T.CapsuleGeometry(.5,1,3,8),pm={};
const pmat=c=>pm[c]||(pm[c]=new T.MeshLambertMaterial({color:c}));
const part=(p,g,c,sx,sy,sz,x=0,y=0,z=0)=>{const m=new T.Mesh(g,pmat(c));m.scale.set(sx,sy,sz);m.position.set(x,y,z);p.add(m);return m;};
const joint=(p,x,y)=>{const j=new T.Group();j.position.set(x,y,0);p.add(j);return j;};
const blobM=new T.MeshBasicMaterial({color:0,transparent:true,opacity:.28,depthWrite:false}),blobG=new T.CircleGeometry(.38,16);
function person(shirt,pants,bag){const o=new T.Group(),hip=joint(o,0,.9),skin='#b97f5a';
part(hip,C,shirt,.42,.32,.27,0,.34);part(hip,G,pants,.34,.16,.22,0,.04);part(hip,S,skin,.26,.3,.26,0,.86);part(hip,S,'#17110e',.29,.2,.29,0,.96,-.02);
for(const x of[-.06,.06])part(hip,S,'#111',.035,.035,.02,x,.87,.125);if(bag)part(hip,G,bag,.32,.42,.16,0,.36,-.21);
const legs=[-.11,.11].map(x=>{const a=joint(hip,x,0);part(a,C,pants,.16,.22,.16,0,-.21);const k=joint(a,0,-.43);part(k,C,pants,.13,.22,.13,0,-.2);part(k,G,'#222',.14,.09,.28,0,-.425,.06);return[a,k];});
const arms=[-.27,.27].map(x=>{const a=joint(hip,x,.56);part(a,C,shirt,.11,.14,.11,0,-.14);const e=joint(a,0,-.3);part(e,C,skin,.085,.14,.085,0,-.13);return[a,e];});
const b=new T.Mesh(blobG,blobM);b.rotation.x=-Math.PI/2;b.position.y=.09;o.add(b);o.u={hip,legs,arms,ph:0,t:0};return o;}
function anim(o,sp,dt){const u=o.u,run=cl((sp-3)/2,0,1),A=sp<.15?0:.45+.35*run;u.t+=dt;if(A)u.ph+=sp*dt*Math.PI*2/(3.4*Math.sin(A)*(1+run*.6));
let h=0;u.legs.forEach(([a,k],i)=>{const p=u.ph+i*Math.PI,w=1-Math.exp(-dt*14),lift=A?Math.max(0,Math.sin(p))*(.10+run*.08):0,ik=solveLeg(A*.27*Math.cos(p),.88-lift);a.rotation.x+=(ik.hip-a.rotation.x)*w;k.rotation.x+=(ik.knee-k.rotation.x)*w;h=Math.max(h,.43*Math.cos(a.rotation.x)+.47*Math.cos(a.rotation.x+k.rotation.x));});
u.arms.forEach(([a,e],i)=>{a.rotation.x=A*.9*Math.sin(u.ph+i*Math.PI);a.rotation.z=(i?1:-1)*.07;e.rotation.x=-.2-run;});
u.hip.position.y=h+(A?0:Math.sin(u.t*2)*.006);u.hip.rotation.x=run*.18;}

/* third person */
const me=person('#0f6b45','#22304a','#b6351f'),pl=new V3_();me.visible=false;let dist=4.5,targetDist=4.5,spd=0;
const baseStart=startWalk,baseStep=walkStep,baseStand=(x,z)=>canStand(x,z);
startWalk=()=>{baseStart();pl.set(cam.position.x,0,cam.position.z);pitch=lookP=-.22;me.rotation.y=yaw+Math.PI;scene.add(me);cam.fov=cam.aspect<.8?66:55;cam.updateProjectionMatrix();};
btW.onclick=()=>mode=='walk'?go('Aerial'):startWalk();
walkStep=dt=>{dist+=(targetDist-dist)*(1-Math.exp(-dt*12));cam.position.set(pl.x,1.7,pl.z);baseStep(dt);const nx=cam.position.x,nz=cam.position.z;spd=Math.hypot(nx-pl.x,nz-pl.z)/dt;
if(spd>.2){const d=Math.atan2(nx-pl.x,nz-pl.z)-me.rotation.y;me.rotation.y+=Math.atan2(Math.sin(d),Math.cos(d))*(1-Math.exp(-dt*10));}
pl.set(nx,0,nz);me.position.copy(pl);anim(me,spd,dt);
const d=scene==out?dist:Math.min(dist,2.6),p=cl(lookP,-.9,.25),f=view==1?-1:1,dx=f*Math.sin(lookY)*Math.cos(p),dz=f*Math.cos(lookY)*Math.cos(p);let r=.3;
while(r<d&&baseStand(nx+dx*(r+.3),nz+dz*(r+.3)))r+=.25;r=Math.max(2.4,Math.min(r,d));
let X=nx+dx*r,Y=cl(1.5-Math.sin(p)*d,.6,14),Z=nz+dz*r;
if(scene!=out){const ub=scene.userData.b,bx=ub?ub[0]-.3:scene==cls?10.9:2,bz=ub?ub[1]-.3:scene==cls?7.7:19.8;X=cl(nx+dx*d,-bx,bx);Z=cl(nz+dz*d,-bz,bz);Y=cl(Y+(d-Math.hypot(X-nx,Z-nz))*.5,.6,3.1);}
if(view==2){if(scene==cor&&nx<-1.5&&lookP<-.3)cam.position.set(-2.65,1.85,nz);else cam.position.set(nx,1.65,nz);cam.rotation.set(lookP,lookY,0,'YXZ');return;}
cam.position.set(X,Y,Z);cam.lookAt(nx,1.05,nz);};
R.domElement.addEventListener('wheel',e=>{if(mode=='walk'){e.preventDefault();targetDist=cl(targetDist+e.deltaY*.005,2,12);}},{passive:false});

/* sky, sun, moon, stars */
const sky=new T.Mesh(new T.SphereGeometry(1300,24,12),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{a:{value:new T.Color()},b:{value:new T.Color()},uFogCol:{value:new T.Color('#cfd6da')},uFogMix:{value:0}},
vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:'uniform vec3 a,b,uFogCol;uniform float uFogMix;varying vec3 p;void main(){float y=max(normalize(p).y,0.);vec3 col=mix(b,a,pow(y,.55));float haze=pow(1.-y,2.2)*uFogMix;col=mix(col,uFogCol,clamp(haze,0.,.92));gl_FragColor=vec4(col,1.);\n#include <colorspace_fragment>\n}'}));
sky.renderOrder=-2;sky.frustumCulled=false;out.add(sky);
const tex=(draw)=>{const c=document.createElement('canvas');c.width=c.height=128;draw(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;};
const soft=tex(g=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'#fff');r.addColorStop(.3,'#fff8');r.addColorStop(1,'#fff0');g.fillStyle=r;g.fillRect(0,0,128,128);});
const orb=(r,o)=>{const m=new T.Mesh(new T.SphereGeometry(r,20,16),new T.MeshBasicMaterial({fog:false,transparent:true,...o}));out.add(m);return m;};
const sunM=orb(22,{}),moonM=orb(18,{map:tex(g=>{g.fillStyle='#e8e8e0';g.fillRect(0,0,128,128);g.fillStyle='#9996';for(let i=0;i<45;i++){g.beginPath();g.arc(Math.random()*128,Math.random()*128,2+Math.random()*8,0,7);g.fill();}})});
const pts=(a,size,color,extra)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));const p=new T.Points(g,new T.PointsMaterial({size,color,transparent:true,depthWrite:false,fog:false,...extra}));out.add(p);return p;};
const sa=[];for(let i=0;i<700;i++){const a=Math.random()*6.28,y=.05+Math.random()*.95,r=Math.sqrt(1-y*y);sa.push(Math.cos(a)*r*1200,y*1200,Math.sin(a)*r*1200);}
const stars=pts(sa,1.6,'#fff',{sizeAttenuation:false});

/* streetlights along existing walkways, with glow */
const la=[],lm=[];for(const[a,b,c,d,h]of lines){const L=Math.hypot(c-a,d-b);for(let s=8;s<L;s+=26){const x=a+(c-a)*s/L-(d-b)/L*(h+.7),z=b+(d-b)*s/L+(c-a)/L*(h+.7);if(la.length<270&&inside(x,z)&&free(x,z,.8)&&!onLine(x,z,.3)&&!lm.some(q=>Math.hypot(q[0]-x,q[1]-z)<14)){lm.push([x,z]);la.push(x,4.2,z);trunks.push([x,z]);}}}
const poles=new T.InstancedMesh(geo.cyl,pmat('#555b60'),lm.length),o3=new T.Object3D();lm.forEach(([x,z],i)=>{o3.position.set(x,2.1,z);o3.scale.set(.14,4.2,.14);o3.updateMatrix();poles.setMatrixAt(i,o3.matrix);});out.add(poles);
const glow=pts(la,5,'#ffd08a',{map:soft,blending:T.AdditiveBlending,fog:true});

/* clouds and birds */
const puff=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
for(const[x,y,r]of[[128,120,78],[80,142,56],[178,140,60],[105,92,52],[158,95,48],[55,155,36],[205,158,38]]){const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'#fff');q.addColorStop(.6,'#fffd');q.addColorStop(1,'#fff0');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);}
const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;})();
const cm=new T.MeshBasicMaterial({map:puff,transparent:true,depthWrite:false,fog:false,opacity:.88,side:T.DoubleSide}),clouds=new T.Group();out.add(clouds);
for(let i=0;i<100;i++){const m=new T.Mesh(new T.PlaneGeometry(1,1),cm);m.rotation.x=-Math.PI/2;m.scale.set(120+rnd()*160,70+rnd()*90,1);m.position.set(rnd()*1400-700,140+rnd()*80,rnd()*1400-700);clouds.add(m);}
const bg=new T.BufferGeometry();bg.setAttribute('position',new T.Float32BufferAttribute([0,0,.25,-1,.3,-.15,0,0,-.2,0,0,.25,1,.3,-.15,0,0,-.2],3));
const birds=new T.InstancedMesh(bg,new T.MeshBasicMaterial({color:'#222',side:T.DoubleSide}),14);birds.count=3;birds.frustumCulled=false;out.add(birds);

/* NPC students: only on walkway stretches that are clear end to end */
const npcs=[];for(const[a,b,c,d]of lines){const L=Math.hypot(c-a,d-b);if(npcs.length<6&&L>22&&[...Array(41).keys()].every(i=>canStand(a+(c-a)*i/40,b+(d-b)*i/40))&&!npcs.some(n=>Math.hypot(n.a-a,n.b-b)<25)){const i=npcs.length,m=person(['#c0392b','#2d6cdf','#e0a800','#7d3c98','#eee','#148f77'][i],['#333','#4a5568','#5b4636'][i%3],i%2?'#222':null);m.clear();out.add(m);npcs.push({m,a,b,c,d,L,s:rnd()*L,dir:1});}}

/* time of day: hour, zenith, horizon, sun colour, sun power, fill power, fog near */
const K=[[6,'#3d5a8c','#f2a978','#ffb070',1,.9,160],[7,'#7fa9d6','#eef4fb','#ffdca8',2,1.3,200],[14,'#6c9fd6','#e6eef7','#fffaf0',2.8,1.7,500],[16,'#7fa9d6','#e6eef7','#fff2dc',2.6,1.5,450],[17.5,'#5b6fb0','#ff9e73','#ff9140',2.2,1.1,350],[19,'#1b2450','#54406a','#8fa8ff',.4,.6,300],[21,'#050b22','#16254a','#9db4ff',.55,.55,350]];
let hour=7,target=7,night=0;const ui=document.createElement('details');
const lerpC=(out_,a,b,t)=>out_.set(a).lerp(new T.Color(b),t);
setTime=h=>{let i=0;while(i<K.length-2&&h>K[i+1][0])i++;const a=K[i],b=K[i+1],t=cl((h-a[0])/(b[0]-a[0]),0,1),n=k=>a[k]+(b[k]-a[k])*t;
night=cl((h-17.8)/1.4,0,1);const U=sky.material.uniforms;lerpC(U.a.value,a[1],b[1],t);lerpC(U.b.value,a[2],b[2],t);
out.background.copy(U.b.value);out.fog.color.copy(U.b.value);out.fog.near=n(6);out.fog.far=1400;
const q=(h-6)/12.4*Math.PI,sd=new V3_(Math.cos(q),Math.sin(q),.4).normalize(),mq=cl((h-17)/8,0,1)*Math.PI,md=new V3_(Math.cos(mq),Math.sin(mq)*.8+.05,-.5).normalize();
lerpC(sun.color,a[3],b[3],t);sun.intensity=n(4);hemi.intensity=n(5);hemi.color.set('#fff').lerp(new T.Color('#8ea6ff'),night);
const l=h<18.4?sd:md;sun.position.set(l.x*200,Math.max(30,l.y*200),l.z*200);
sunM.userData.d=sd;moonM.userData.d=md;sunM.material.color.copy(sun.color);sunM.visible=sd.y>-.04&&h<19;moonM.material.opacity=night;stars.material.opacity=night;glow.material.opacity=night;
cm.color.set('#fff').lerp(U.b.value,.08).multiplyScalar(1-night*.75);facadeMats.forEach(m=>m.emissiveIntensity=night*.95);R.toneMappingExposure=1.15;R.shadowMap.needsUpdate=true;
const hh=Math.floor(h),mm=String(Math.floor((h-hh)*60)).padStart(2,'0');ui.dataset.t=`${(hh+11)%12+1}:${mm} ${hh<12?'AM':'PM'} · ${h<9?'Light mist':h<17?'Clear':h<19?'Golden hour':'Clear night'}`;};
slider.oninput=()=>{target=+slider.value;};
timeB.forEach(b=>b.onclick=()=>{target=+b.dataset.h;slider.value=target;auto.checked=false;timeB.forEach(x=>x.classList.toggle('on',x==b));});

/* panel, quality, sound */
ui.style.cssText='position:fixed;left:10px;top:98px;z-index:5;background:#fffd;color:#111;border-radius:12px;padding:7px 10px;font:13px system-ui;max-width:220px';
ui.innerHTML='<summary></summary><label><input type="checkbox" id="xa"> Auto day–night</label><br><label><input type="checkbox" id="xn" checked> Students</label><br><label><input type="checkbox" id="xs"> Ambient sound</label><br>Quality <select id="xq"><option>Low</option><option>Medium</option><option>High</option></select>';
document.body.append(ui);const $=s=>ui.querySelector(s),auto=$('#xa'),qs=$('#xq'),sum=$('summary');
const quality=q=>{prCap=[1,1.25,1.75][q];R.setPixelRatio(Math.min(devicePixelRatio,prCap));R.setSize(innerWidth,innerHeight);sun.castShadow=q>0;const s=q>1?2048:1024;if(sun.shadow.mapSize.x!=s){sun.shadow.mapSize.set(s,s);sun.shadow.map?.dispose();sun.shadow.map=null;}clouds.visible=birds.visible=q>0;uWind.value=q>0?1:0;R.shadowMap.needsUpdate=true;};
const weak=weakDevice(R.getContext());
qs.selectedIndex=startQuality(weak);quality(qs.selectedIndex);qs.onchange=()=>quality(qs.selectedIndex);
let uhdOff=null;
adaptQuality(()=>{
  if(uhdOff&&uhdOff()){return 'UHD off';}
  if(prCap>1.25){prCap=1.25;R.setPixelRatio(Math.min(devicePixelRatio,prCap));R.setSize(innerWidth,innerHeight);return 'resolution 1.25×';}
  if(sun.castShadow&&sun.shadow.mapSize.x>1024){sun.shadow.mapSize.set(1024,1024);sun.shadow.map?.dispose();sun.shadow.map=null;R.shadowMap.needsUpdate=true;return 'soft shadows';}
  if(prCap>1.0){prCap=1.0;R.setPixelRatio(Math.min(devicePixelRatio,prCap));R.setSize(innerWidth,innerHeight);return 'resolution 1.0×';}
  if(sun.castShadow){sun.castShadow=false;R.shadowMap.needsUpdate=true;return 'shadows off';}
  if(prCap>0.85){prCap=0.85;R.setPixelRatio(Math.min(devicePixelRatio,prCap));R.setSize(innerWidth,innerHeight);return 'resolution 0.85×';}
  if(qs.selectedIndex>0){const nextCap=prCap;qs.selectedIndex--;quality(qs.selectedIndex);prCap=Math.min(prCap,nextCap);R.setPixelRatio(Math.min(devicePixelRatio,prCap));R.setSize(innerWidth,innerHeight);return 'Low quality';}
  return null;
});
let ac,gain,chirp=2;const tone=(f,f2,len,vol)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f2,t+len);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+len);};
$('#xs').onchange=e=>{if(!ac){ac=new AudioContext();const b=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate),d=b.getChannelData(0);for(let i=0,v=0;i<d.length;i++)d[i]=v=(v+.02*(Math.random()*2-1))/1.02;const s=ac.createBufferSource();s.buffer=b;s.loop=true;gain=ac.createGain();gain.gain.value=.25;s.connect(gain).connect(ac.destination);s.start();}e.target.checked?ac.resume():ac.suspend();};
document.addEventListener('visibilitychange',()=>{if(ac){document.hidden?ac.suspend():$('#xs').checked&&ac.resume();}});

let st=0,animTick=0;upgrade=dt=>{uT.value+=dt;animTick++;const t=uT.value;
if(auto.checked){target+=dt*.2;if(target>21)target=7;}
if((st-=dt)<0&&Math.abs(target-hour)>.005){st=.1;hour=auto.checked?target:hour+(target-hour)*.25;setTime(hour);}
me.visible=mode=='walk'&&view!=2;life(dt);world(dt);
sky.position.copy(cam.position);stars.position.copy(cam.position);for(const m of[sunM,moonM])m.position.copy(m.userData.d).multiplyScalar(1100).add(cam.position);
for(const c of clouds.children){c.position.x+=dt*2;if(c.position.x>700)c.position.x=-700;}
for(let i=0;i<14;i++){const a=t*.15+i*.23,r=70+i*4;o3.position.set(Math.cos(a)*r,38+i%5*3,Math.sin(a)*r);o3.rotation.set(0,-a,0);o3.scale.set(1.3,Math.sin(t*9+i)*2,1.3);o3.updateMatrix();birds.setMatrixAt(i,o3.matrix);}birds.instanceMatrix.needsUpdate=true;birds.visible=clouds.visible&&night<.5;
const show=$('#xn').checked&&qs.selectedIndex>0,npcFar=[85,135,230][qs.selectedIndex];
for(const n of npcs){if(!n.hold)n.s+=n.dir*dt*1.3;if(n.s>n.L||n.s<0){n.dir*=-1;n.s=cl(n.s,0,n.L);}const k=n.s/n.L;n.m.position.set(n.a+(n.c-n.a)*k,0,n.b+(n.d-n.b)*k);if(!n.hold)n.m.rotation.y=Math.atan2((n.c-n.a)*n.dir,(n.d-n.b)*n.dir);
const d=cam.position.distanceTo(n.m.position);n.m.visible=show&&d<npcFar;if(n.m.visible&&(d<65||animTick%2==0))anim(n.m,n.hold?0:1.3,d<65?dt:dt*2);}
if(ac&&ac.state=='running'&&(chirp-=dt)<0){chirp=night>.5?.35:1+Math.random()*3;night>.5?tone(4300,4200,.08,.02):tone(2200+Math.random()*900,3400,.15,.05);}
sum.textContent=ui.dataset.t+(mode=='walk'?` · ${spd<.15?'Idle':spd>3.5?'Run':'Walk'} ${(spd*3.6).toFixed(0)} km/h`:'');
ui.style.display=mode=='drone'?'none':'';};
/* student life */
const extra=[],spot=(x,z,p)=>inside(x,z)&&free(x,z,p)&&canStand(x,z);
const shirts=['#d35400','#1f7a8c','#9b2c5a','#506b2f','#3b4ba8','#ecf0f1'];
const add=(x,z,ry,o={})=>{const i=extra.length,m=person(shirts[i%6],['#222a38','#555','#6b4e3d'][i%3],i%2?'#333':null);m.clear();m.position.set(x,0,z);m.rotation.y=ry;out.add(m);extra.push({m,...o});return m;};
const sit=m=>{m.u.hip.position.y=.53;for(const[a,k]of m.u.legs){a.rotation.x=-1.5;k.rotation.x=1.5;}for(const[a,e]of m.u.arms){a.rotation.x=-.35;e.rotation.x=-.8;}};
let benches=0;for(const[a,b,c,d,h]of lines)for(const[f,sd]of[[.5,1],[.5,-1],[.25,1],[.75,-1]]){const L=Math.hypot(c-a,d-b);if(benches>=5||L<5)continue;let nx=-(d-b)/L*sd,nz=(c-a)/L*sd;const x=a+(c-a)*f+nx*(h+1),z=b+(d-b)*f+nz*(h+1);
if(!spot(x,z,.7)||onWalk(x,z,0)||extra.some(e=>Math.hypot(e.m.position.x-x,e.m.position.z-z)<16))continue;benches++;
const g=new T.Group();g.position.set(x,0,z);g.rotation.y=Math.atan2(-nx,-nz);part(g,G,'#7a4a24',1.6,.08,.45,0,.42,0);part(g,G,'#7a4a24',1.6,.4,.07,0,.75,-.22);for(const s of[-.7,.7])part(g,G,'#333',.08,.42,.4,s,.21,0);out.add(g);trunks.push([x,z]);
const m=add(x,z,g.rotation.y,{sit:1,bench:g});sit(m);}
let groups=0;for(const[,px,pz]of PLACES){if(groups>=4)break;let found=null;for(let r=9;r<30&&!found;r+=2)for(let a=0;a<6.28;a+=.4){const x=px+Math.sin(a)*r,z=pz+Math.cos(a)*r;if(spot(x,z,1.2)&&spot(x+1.1,z,.8)){found=[x,z];break;}}
if(found){const[x,z]=found;groups++;add(x,z,Math.PI/2);add(x+1.1,z,-Math.PI/2);trunks.push([x,z],[x+1.1,z]);}}
for(let i=0;i<3;i++){const rx=9+i*2,rz=18+i*5,ok=[...Array(60).keys()].every(k=>canStand(-25+Math.cos(k*.105)*rx,-7+Math.sin(k*.105)*rz));if(ok)add(-25,-7,0,{field:[rx,rz],a:i*2.1});}

/* grass tufts that sway */
const gm=surface(new T.MeshLambertMaterial({color:'#5f9a3a'}),true),tufts=new T.InstancedMesh(new T.ConeGeometry(.12,.45,3),gm,1800),d3=new T.Object3D();let gn=0;
for(let i=0;i<9000&&gn<1800;i++){const x=Math.random()*190-90,z=Math.random()*200-100;if(spot(x,z,1)&&!onLine(x,z,1)&&!onWalk(x,z)){d3.position.set(x,.15,z);d3.scale.setScalar(.6+Math.random()*.7);d3.updateMatrix();tufts.setMatrixAt(gn++,d3.matrix);}}tufts.count=gn;out.add(tufts);

/* first person / third person */
let view=0;const vb=document.createElement('button'),VN=['👁 Behind','👁 Front','👁 First person'];
vb.style.cssText='position:fixed;left:12px;bottom:210px;z-index:5;border:0;border-radius:12px;padding:10px 12px;background:#fffd;color:#111;font:600 13px system-ui';
const setView=v=>{view=v;vb.textContent=VN[v];pitch=lookP=v==2?0:-.22;};setView(0);vb.onclick=()=>setView((view+1)%3);document.body.append(vb);
addEventListener('keydown',e=>{if(mode=='walk'&&e.key.toLowerCase()=='v')setView((view+1)%3);});
const fingers=new Map();let gap=0;
R.domElement.addEventListener('pointerdown',e=>{if(e.pointerType=='touch'&&e.pointerId!==joy.id){fingers.set(e.pointerId,e);if(fingers.size>=2){gap=0;drag=null;}}});
addEventListener('pointermove',e=>{if(!fingers.has(e.pointerId))return;fingers.set(e.pointerId,e);if(mode=='walk'&&fingers.size==2){const[p,q]=[...fingers.values()],g=Math.hypot(p.clientX-q.clientX,p.clientY-q.clientY);if(gap)targetDist=cl(targetDist+(gap-g)*.022,2,12);gap=g;drag=null;}});
for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{if(!fingers.has(e.pointerId))return;fingers.delete(e.pointerId);gap=0;if(mode=='walk'&&fingers.size==1){const[rem]=fingers.values();drag=[rem.pointerId,rem.clientX,rem.clientY];}});

/* weather: Sunny, Cloudy, Rainy, Foggy, Snow */
ui.insertAdjacentHTML('beforeend','<br>Weather <select id="xw"><option>Sunny</option><option>Cloudy</option><option>Rainy</option><option>Foggy</option><option>Snow</option><option>Storm</option></select><div id="xwb" style="display:flex;gap:4px;margin:6px 0"><button data-w="0">☀️ Sun</button><button data-w="2">🌧 Rain</button><button data-w="5">⛈ Storm</button><button data-w="4">❄️ Snow</button></div>');
const ws=$('#xw'),RN=1600,rp=new Float32Array(RN*6),rg=new T.BufferGeometry();
for(let i=0;i<RN;i++){const x=Math.random()*70-35,y=Math.random()*35,z=Math.random()*70-35;rp.set([x,y,z,x+.05,y+.9,z],i*6);}rg.setAttribute('position',new T.BufferAttribute(rp,3));
const rain=new T.LineSegments(rg,new T.LineBasicMaterial({color:'#b9c8d8',transparent:true,opacity:.6}));rain.frustumCulled=false;rain.visible=false;out.add(rain);
const SN=1500,sp_=new Float32Array(SN*3),sph=new Float32Array(SN),sg=new T.BufferGeometry();
for(let i=0;i<SN;i++){sp_[i*3]=Math.random()*76-38;sp_[i*3+1]=Math.random()*36;sp_[i*3+2]=Math.random()*76-38;sph[i]=Math.random()*6.283;}
sg.setAttribute('position',new T.BufferAttribute(sp_,3));
const snow=new T.Points(sg,new T.PointsMaterial({map:soft,color:'#f4f9ff',size:.55,transparent:true,opacity:.85,depthWrite:false,fog:true}));snow.frustumCulled=false;snow.visible=false;out.add(snow);
const clearTime=setTime;
setTime=h=>{clearTime(h);const w=ws.selectedIndex,grey=[0,.55,.82,.78,.48,.94][w];
const gc=new T.Color(w==3?'#cfd6da':w==4?'#c8d8e8':w==5?'#444d58':'#7e8b98').multiplyScalar(1-night*.82),U=sky.material.uniforms;
U.a.value.lerp(gc,grey);U.b.value.lerp(gc,grey);
U.uFogCol.value.copy(w==4?new T.Color('#d2e2f0').multiplyScalar(1-night*.72):U.b.value);
U.uFogMix.value=[0,.28,.72,.94,.52,.85][w];
out.background.copy(U.b.value);out.fog.color.copy(U.uFogCol.value);
if(w==2){out.fog.near=35;out.fog.far=520;}
else if(w==3){out.fog.near=10;out.fog.far=230;}
else if(w==5){out.fog.near=22;out.fog.far=360;}
else if(w==4){out.fog.near=70;out.fog.far=760;sun.color.lerp(new T.Color('#d8eaff'),.45);hemi.color.lerp(new T.Color('#dceeff'),.45);}
sun.intensity*=[1,.5,.26,.38,.62,.13][w];cm.opacity=[.88,.95,.95,.65,.8,.98][w];
if(w){sunM.visible=false;stars.material.opacity=moonM.material.opacity=w==4?night*.25:0;cm.color.multiplyScalar(w==2?.58:w==4?.96:w==5?.36:.85);}
if(w==4)R.toneMappingExposure=1.08;
uSky.value.copy(U.b.value);ui.dataset.t=ui.dataset.t.split(' · ')[0]+' · '+(w?ws.value:night>.5?'Clear night':'Sunny');};
const wbs=[...ui.querySelectorAll('#xwb button')],markW=()=>wbs.forEach(b=>b.classList.toggle('on',+b.dataset.w==ws.selectedIndex));
ws.onchange=()=>{setTime(hour);markW();};wbs.forEach(b=>b.onclick=()=>{ws.selectedIndex=+b.dataset.w;ws.onchange();});markW();
const bolt=new T.AmbientLight('#cfe0ff',0);out.add(bolt);let boltT=3,flash=0;
const life=dt=>{const show=$('#xn').checked&&qs.selectedIndex>0,far=[80,125,230][qs.selectedIndex];
for(const e of extra){const m=e.m;if(e.field&&!e.hold){e.a+=dt*1.2/e.field[1];const x=-25+Math.cos(e.a)*e.field[0],z=-7+Math.sin(e.a)*e.field[1];m.rotation.y=Math.atan2(x-m.position.x,z-m.position.z);m.position.set(x,0,z);}
const d=cam.position.distanceTo(m.position);m.visible=show&&d<far;if(m.visible&&!e.sit&&(d<65||animTick%2==0))anim(m,e.field&&!e.hold?1.2:0,d<65?dt:dt*2);}
const storm=ws.selectedIndex==5&&scene==out,wet=(ws.selectedIndex==2&&scene==out)||storm,snowy=ws.selectedIndex==4&&scene==out;
uWind.value+=((storm?2.6:wet?1.3:1)-uWind.value)*Math.min(1,dt);
if(storm&&!calm&&(boltT-=dt)<0){boltT=3+Math.random()*7;flash=1;if(ac)tone(75,28,1.8,.5);}flash*=Math.exp(-dt*5);bolt.intensity=flash>.02?flash*(2.2+Math.sin(uT.value*70)*1.4):0;
uWet.value+=((wet?1.3:0)-uWet.value)*Math.min(1,dt*1.8);if(scene!=out)uWet.value=0;
uSnow.value+=((snowy?1:0)-uSnow.value)*Math.min(1,dt*1.2);if(scene!=out)uSnow.value=0;
rain.visible=wet;if(wet){rain.rotation.z=storm?.32:0;rg.setDrawRange(0,Math.min(RN,[600,1050,RN][qs.selectedIndex]*(storm?1.5:1))*2);for(let i=1;i<rp.length;i+=6){let y=rp[i]-dt*(storm?50:30);if(y<0)y+=35;rp[i]=y;rp[i+3]=y+.95;}rg.attributes.position.needsUpdate=true;rain.position.set(cam.position.x,Math.max(0,cam.position.y-20),cam.position.z);}
snow.visible=snowy;if(snowy){sg.setDrawRange(0,[500,900,SN][qs.selectedIndex]);const tt=uT.value;for(let i=0;i<SN;i++){const j=i*3;let x=sp_[j]+Math.sin(tt*.9+sph[i])*dt*1.3,y=sp_[j+1]-dt*(2.4+(i%5)*.28),z=sp_[j+2]+Math.cos(tt*.7+sph[i])*dt*.9;if(y<0)y+=36;if(x>38)x-=76;if(x<-38)x+=76;if(z>38)z-=76;if(z<-38)z+=76;sp_[j]=x;sp_[j+1]=y;sp_[j+2]=z;}sg.attributes.position.needsUpdate=true;snow.position.set(cam.position.x,Math.max(0,cam.position.y-20),cam.position.z);}
if(gain)gain.gain.value=storm?1.1:wet?.8:.25;tufts.visible=qs.selectedIndex>0&&cam.position.y<[0,95,155][qs.selectedIndex];vb.hidden=mode!='walk';};
/* character customization */
ui.insertAdjacentHTML('beforeend',`<br>Character <select id="cg"><option value="Boy">Classic boy</option><option value="Girl">Classic girl</option></select><br>Outfit <select id="co"><option>Shirt</option><option>Panjabi / Kameez</option><option>Lab coat</option></select><br>Colour <input type="color" id="cc" value="#0f6b45"> Pants <input type="color" id="cp" value="#22304a"><br>Bag <select id="cb"><option value="#b6351f">Red</option><option value="#1d4e89">Blue</option><option value="#222222">Black</option><option value="">None</option></select><br><label>Own 3D model (.glb) <input type="file" id="cf" accept=".glb" style="width:190px"></label>`);
ui.style.maxHeight='62vh';ui.style.overflowY='auto';
let mixer=null,model=null,acts={},cur=null,groundIK=null;const heroes={};
const dress=()=>{const girl=$('#cg').value=='Girl',use3d=$('#cg').value=='3D Walker',hero=heroes[$('#cg').value],fit=$('#co').selectedIndex,top=fit==2?'#f4f4f4':$('#cc').value,n=person(top,$('#cp').value,$('#cb').value||null),h=n.u.hip,skin='#b97f5a';
part(h,C,skin,.11,.07,.11,0,.68);part(h,S,skin,.045,.065,.055,0,.84,.13);part(h,G,'#7a3b35',.07,.015,.012,0,.78,.12);
for(const s of[-1,1]){part(h,S,skin,.04,.07,.04,s*.13,.86);part(h,G,'#17110e',.065,.014,.015,s*.06,.91,.12);part(h,S,top,.15,.14,.19,s*.21,.54);}
for(const[,e]of n.u.arms)part(e,S,skin,.08,.11,.06,0,-.29);
if(fit||girl)part(h,new T.CylinderGeometry(.17,.25,.5,12),top,1,1,.7,0,-.1);
if(girl){part(h,C,'#17110e',.24,.22,.12,0,.72,-.12);part(h,S,'#17110e',.16,.16,.16,0,.96,-.13);part(h,G,'#d9486e',.09,.55,.03,-.11,.36,.15);}
me.clear();me.add(...(hero?[hero.g]:use3d&&model?[model]:n.children));me.u=n.u;if(girl)me.scale.setScalar(.95);else me.scale.setScalar(1);};
for(const i of['#cg','#co','#cc','#cp','#cb'])$(i).onchange=dress;dress();
$('#cf').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const[{GLTFLoader},{MeshoptDecoder}]=await Promise.all([import('three/addons/loaders/GLTFLoader.js'),import('three/addons/libs/meshopt_decoder.module.js')]);const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);const g=await loader.parseAsync(await f.arrayBuffer(),'');
const bb=new T.Box3().setFromObject(g.scene),k=1.75/(bb.max.y-bb.min.y);model=new T.Group();g.scene.scale.multiplyScalar(k);g.scene.position.y=-bb.min.y*k;model.add(g.scene);mixer=new T.AnimationMixer(g.scene);groundIK=createGroundIK(T,g.scene);acts={};cur=null;
for(const n of['idle','walk','run']){const c=g.animations.find(a=>a.name.toLowerCase().includes(n));if(c)acts[n]=mixer.clipAction(c);}if(![...$('#cg').options].some(o=>o.value=='3D Walker'))$('#cg').add(new Option('3D Walker'));$('#cg').value='3D Walker';dress();}catch(err){alert('Could not load this model.');}};

/* interiors */
const room=(name,w,d,floor,wall,build)=>{const s=new T.Scene();s.name=name;s.background=new T.Color(wall);s.userData={b:[w/2,d/2],ob:[]};
const l=new T.DirectionalLight('#fff2dc',1.1);l.position.set(3,8,5);s.add(new T.HemisphereLight('#fff','#887766',1.7),l);bins.clear();
const B_=(c,x,y,z,a,b,e,solidIt)=>{box(s,c,x,y,z,a,b,e);if(solidIt)s.userData.ob.push([x,z,a/2,e/2]);};
B_(floor,0,-.05,0,w,.1,d);B_('#f2efe8',0,4.05,0,w,.1,d);for(const q of[-1,1]){B_(wall,q*w/2,2,0,.2,4,d);B_(wall,0,2,q*d/2,w,4,.2);for(let z=-d/2+2.5;z<d/2-1;z+=3.5){B_('#8fc7ee',q*(w/2-.12),2.2,z,.05,1.6,1.8);B_('#5b4030',q*(w/2-.14),2.2,z,.05,1.6,.08);}}
B_('#6b4226',0,1.3,d/2-.13,1.6,2.6,.08);build(B_,w,d);
for(const{g,c,l}of bins.values()){const m=new T.InstancedMesh(geo[g],M(c),l.length);l.forEach((x,i)=>m.setMatrixAt(i,x));s.add(m);}return s;};
const rooms={Library:room('Library',16,18,'#b89b74','#e8dcc4',B_=>{for(const x of[-5.5,5.5])for(const z of[-6,-2.5,1,4.5]){B_('#6b4226',x,1.2,z,3.6,2.4,.5,1);for(let r=0;r<4;r++)for(let i=0;i<16;i++)for(const q of[-.27,.27])B_(['#a33','#247','#2a6','#c93','#639'][(i*3+r)%5],x-1.6+i*.21,.4+r*.55,z+q,.15,.38+(i%3)*.04,.06);}
for(const z of[-4,.5]){B_('#8a5a2b',0,.75,z,2.6,.08,1.2,1);for(const x of[-1.1,1.1])B_('#5b3a1c',x,.37,z,.12,.74,1);for(const x of[-.7,.7])for(const q of[-1,1]){B_('#2d4a6b',x,.45,z+q,.5,.08,.5);B_('#2d4a6b',x,.75,z+q*1.22,.5,.55,.07);}B_('#f5f5ee',.3,.8,z,.4,.02,.3);}}),
Mosque:room('Mosque',18,18,'#e9e6df','#f3f0e6',(B_,w,d)=>{for(let z=-6;z<7;z+=1.5){B_('#17603f',0,.01,z,14,.02,1.35);B_('#d8c27a',0,.022,z-.55,14,.01,.1);}
for(const x of[-5,5])for(const z of[-4,2]){B_('#e4dfd0',x,2,z,.6,4,.6,1);B_('#c7a855',x,3.6,z,.75,.2,.75);}
B_('#0e4a32',0,1.5,-8.8,2,3,.15);B_('#c7a855',0,3.1,-8.75,2.4,.2,.2);for(const x of[-1.1,1.1])B_('#c7a855',x,1.5,-8.75,.2,3,.2);for(let i=0;i<3;i++)B_('#7a4a24',3,.15+i*.3,-8+i*-.25,1.2,.3+i*0,1-i*.25,1);for(const x of[-4,0,4])for(const z of[-3,3])B_('#fff6c8',x,3.85,z,.7,.15,.7);}),
Lab:room('Computer Lab',16,16,'#c9ccd1','#dfe6ea',B_=>{for(const x of[-4.5,0,4.5])for(const z of[-3.5,0,3.5]){B_('#d8d3c4',x,.75,z,2.8,.08,.9,1);for(const q of[-1.3,1.3])B_('#555',x+q,.37,z,.08,.74,.8);for(const q of[-.65,.65]){B_('#151515',x+q,1.12,z-.2,.75,.48,.05);B_('#3fa9e0',x+q,1.12,z-.17,.68,.4,.01);B_('#222',x+q,.81,z+.18,.55,.03,.2);B_('#333',x+q,.45,z+.85,.45,.08,.45);}}
B_('#f8f8f8',0,2.2,-7.85,6,1.8,.05);})};
const go_=(s,x,z,yw)=>{scene=s;setMode('walk');pl.set(x,0,z);cam.position.set(x,1.7,z);yaw=lookY=yw;pitch=lookP=-.2;me.position.copy(pl);me.rotation.y=yw+Math.PI;s.add(me);R.shadowMap.needsUpdate=true;};

/* doors beside existing buildings */
const doors=[['Library','Library',rooms.Library,0,7.4],['Central Mosque','Mosque',rooms.Mosque,0,7.4],['CSE Building','Computer Lab',rooms.Lab,0,6.4],['Civil Building','Classroom',cls,9.5,6.5],['EEE Building','Corridor',cor,0,16]].map(([key,name,s,x,z])=>{const[,px,pz]=PLACES.find(p=>p[0]==key);
const porch=key=='CSE Building'?(()=>{const[ox,oz]=P(453,320),t=-9*Math.PI/180,u=-2.2,v=5.5;return[ox+u*Math.cos(t)+v*Math.sin(t),oz-u*Math.sin(t)+v*Math.cos(t)];})():null;
for(let r=4;r<45;r+=1)for(let a=0;a<6.28;a+=.25){const X=porch?porch[0]:px+Math.sin(a)*r,Z=porch?porch[1]:pz+Math.cos(a)*r;if(porch||spot(X,Z,1)){const m=new T.Mesh(new T.TorusGeometry(.9,.1,8,28),new T.MeshBasicMaterial({color:'#ffd23f'}));m.rotation.x=Math.PI/2;m.position.set(X,.3,Z);out.add(m);return{name,s,x,z,X,Z};}}});

/* vehicles on the road outside campus */
const way=[[-420,-36],[-270,-77],[-170,-104],[-70,-137],[10,-148],[70,-164],[137,-175],[274,-197],[446,-216]],len=way.slice(1).map((p,i)=>Math.hypot(p[0]-way[i][0],p[1]-way[i][1])),total=len.reduce((a,b)=>a+b);
/* closed two-lane routes: out in one lane, back in the other */
const lanes=(p,o=2.8)=>{const side=(q,k)=>q.map((v,i)=>{const a=q[Math.max(0,i-1)],b=q[Math.min(q.length-1,i+1)],L=Math.hypot(b[0]-a[0],b[1]-a[1]);return new T.Vector3(v[0]+(b[1]-a[1])/L*o*k,.16,v[1]-(b[0]-a[0])/L*o*k);});return new T.CatmullRomCurve3([...side(p,1),...side([...p].reverse(),1)],true,'centripetal');};
const routes=[lanes(way),lanes([[11,-128],[35,-99],[62,-68],[95,-31],[128,9],[216,114]])];

const cars=[]; /* filled with 3D models once they load */
const tan=new T.Vector3();
/* gate guard, just inside, beside the booth */
const guard=new T.Group(),gp=[gate.x+gate.ex*9-gate.nx*3,gate.z+gate.ez*9-gate.nz*3];
for(const[c,w,h,d,x,y]of[['#1c2430',.2,.8,.22,-.13,.4],['#1c2430',.2,.8,.22,.13,.4],['#2b4a6f',.55,.72,.32,0,1.16],['#14181f',.57,.09,.34,0,.84],['#2b4a6f',.14,.68,.18,-.36,1.14],['#2b4a6f',.14,.68,.18,.36,1.14],['#a8724f',.3,.32,.28,0,1.68],['#14263d',.36,.12,.36,0,1.89],['#14263d',.3,.04,.16,0,1.84]]){const b=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color:c}));b.position.set(x,y,w==.3&&h==.04?.22:0);guard.add(b);}
guard.position.set(gp[0],0,gp[1]);guard.rotation.y=Math.atan2(-gate.nx,-gate.nz);out.add(guard);
const say=t=>{let e=document.getElementById('guardSay');if(!e){e=document.body.appendChild(document.createElement('div'));e.id='guardSay';e.style.cssText='position:fixed;left:50%;transform:translateX(-50%);top:30%;z-index:12;padding:12px 16px;border-radius:14px;background:#fff;color:#111;font:600 14px system-ui;max-width:80vw';}e.textContent=t;e.hidden=false;setTimeout(()=>e.hidden=true,3500);};
const talkGuard=()=>{talkUntil=performance.now()+3500;gate.want=1;say('দারোয়ান: "Welcome! Opening the gate for you."');};
const drive=dt=>{for(const a of autoGates){a.open=Math.max(0,Math.min(1,a.open+(Math.hypot(pl.x-a.x,pl.z-a.z)<7?dt*1.4:-dt)));for(const g of a.leaves)g.rotation.y=g.userData.r+g.userData.dir*1.5*a.open;}
if(Math.hypot(pl.x-gate.x,pl.z-gate.z)<9)gate.want=1;
if(gate.want&&Math.hypot(pl.x-gate.x,pl.z-gate.z)>45)gate.want=0;gate.open+=Math.max(-dt*.6,Math.min(dt*.6,gate.want-gate.open));
for(const g of gate.leaves)g.rotation.y=g.userData.r+g.userData.dir*1.5*gate.open;
const carFar=mode=='drone'?520:[180,290,460][qs.selectedIndex];for(const k of cars){const u=k.s/k.L;k.path.getPointAt(u,k.g.position);k.path.getTangentAt(u,tan);k.g.rotation.y=Math.atan2(tan.x,tan.z);
k.g.visible=cam.position.distanceTo(k.g.position)<carFar;
if(mode!='walk'||scene!=out||Math.hypot(k.g.position.x-pl.x,k.g.position.z-pl.z)>5)k.s=(k.s+k.v*dt)%k.L;}};

/* enter / talk button */
const act=document.createElement('button'),talk=document.createElement('div');
act.id='act';talk.id='talk';
act.hidden=talk.hidden=true;act.addEventListener('pointerdown',e=>e.stopPropagation());talk.addEventListener('pointerdown',e=>e.stopPropagation());document.body.append(act,talk);let todo=null,friend=null,back=null;
const bye=()=>{if(friend)friend.hold=0;friend=null;talk.hidden=true;};
const far=n=>{const[,x,z]=PLACES.find(p=>p[0]==n);return`${n} is about ${Math.round(Math.hypot(pl.x-x,pl.z-z))} m from here.`;};
const chat=f=>{bye();friend=f;talkUntil=performance.now()+6000;f.hold=1;f.m.rotation.y=Math.atan2(pl.x-f.m.position.x,pl.z-f.m.position.z);talk.innerHTML='<p style="margin:0 0 8px">Hi! Need any help?</p>';talk.hidden=false;
for(const[q,a]of[['Where is the library?',()=>far('Library')],['Where is the mosque?',()=>far('Central Mosque')],['How do I get inside a building?',()=>'Walk to a yellow ring and press Enter.'],['Bye',null]]){const b=document.createElement('button');b.textContent=q;b.style.cssText='display:block;width:100%;margin:4px 0;padding:8px;border:1px solid #ccc;border-radius:8px;background:#f6f6f6;color:#111';b.onclick=()=>a?talk.firstChild.textContent=a():bye();talk.append(b);}};
const look=()=>{todo=null;if(mode!='walk'){bye();return;}
if(scene!=out){if(back&&(scene.userData.hf?scene.userData.y<.3:Object.values(rooms).concat(cls,cor).includes(scene)))todo=['🚪 Go outside (E)',()=>go_(out,back.X,back.Z,yaw)];return;}
if(Math.hypot(pl.x-gp[0],pl.z-gp[1])<3.2){todo=['💬 Talk to Guard (E)',talkGuard];return;}
const d=doors.find(d=>d&&Math.hypot(pl.x-d.X,pl.z-d.Z)<2.5);if(d){todo=['🚪 Enter '+d.name+' (E)',()=>{back=d;go_(d.s,d.x,d.z,d.yaw??(d.s==cls?.9:0));}];return;}
if(friend){if(pl.distanceTo(friend.m.position)>4)bye();return;}
const f=[...npcs,...extra].find(f=>f.m.visible&&f.m.position.distanceTo(pl)<2.6);if(f)todo=['💬 Talk (E)',()=>chat(f)];};
act.onclick=()=>{if(todo){const f=todo[1];bye();f();}};addEventListener('keydown',e=>{if(e.key.toLowerCase()=='e'&&todo)act.onclick();});
const mini=document.body.appendChild(document.createElement('canvas'));mini.width=mini.height=260;mini.style.cssText='position:fixed;right:12px;top:calc(76px + env(safe-area-inset-top,0px));width:130px;height:130px;border-radius:50%;border:2px solid #fff;z-index:5;pointer-events:none';
let miniOn=true,miniT=0,step=0,lx=0,lz=0;const mg=mini.getContext('2d');
const radar=dt=>{const off=!miniOn||mode!='walk'||scene!=out;mini.style.display=off?'none':'';if(off||(miniT-=dt)>0)return;miniT=.1;
mg.fillStyle='#4f6b3a';mg.fillRect(0,0,260,260);mg.save();mg.translate(130,130);mg.scale(1.4,1.4);mg.translate(-pl.x,-pl.z);
mg.strokeStyle='#555';mg.lineWidth=7;mg.beginPath();way.forEach((p,i)=>mg[i?'lineTo':'moveTo'](p[0],p[1]));mg.stroke();
mg.fillStyle='#e8d9c4';for(const[x,z,w,d,c,n]of solids){mg.save();mg.translate(x,z);mg.rotate(Math.atan2(n,c));mg.fillRect(-w,-d,w*2,d*2);mg.restore();}mg.restore();
mg.save();mg.translate(130,130);mg.rotate(-yaw);mg.fillStyle='#ffd23f';mg.beginPath();mg.moveTo(0,-16);mg.lineTo(10,11);mg.lineTo(0,5);mg.lineTo(-10,11);mg.fill();mg.restore();};
const feet=()=>{const d=Math.hypot(pl.x-lx,pl.z-lz);lx=pl.x;lz=pl.z;if(!ac||ac.state!='running'||mode!='walk'||jumpY||d>2)return;step+=d;if(step<.8)return;step=0;
const n=Math.floor(ac.sampleRate*.045),b=ac.createBuffer(1,n,ac.sampleRate),q=b.getChannelData(0);for(let i=0;i<n;i++)q[i]=(Math.random()*2-1)*(1-i/n);
const src=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();src.buffer=b;f.type='lowpass';f.frequency.value=120+Math.random()*100;g.gain.value=.9;src.connect(f).connect(g).connect(ac.destination);src.start();};
const world=dt=>{drive(dt);look();act.hidden=!todo;if(todo&&act.textContent!=todo[0])act.textContent=todo[0];
if(model&&mixer){const n=jumpY>0?'walk':spd<.15?'idle':spd>3.5?'run':'walk',a=acts[n]||acts.walk;if(a!=cur){cur?.fadeOut(.2);a?.reset().fadeIn(.2).play();cur=a;}if(jumpY>0&&a)a.time=a.getClip().duration*.25;model.scale.y=1-Math.sin(land*Math.PI)*.12;mixer.update(dt);if(groundIK&&model.parent===me&&mode==='walk')groundIK(me.position.y);}
const hero=heroes[$('#cg').value];if(hero&&mode=='walk')hero.step(spd,dt);};
window.__x={doors,rooms,cars,go_,npcs,pl};
/* corridor looks out over the real campus */
{cor.background=null;const c2=new T.PerspectiveCamera(),Y=new V3_(0,1,0),turn=new T.Quaternion(),at=new V3_();
draw=()=>{const U=scene.userData,d=scene==cor?doors[4]:U.floors?U.d:null;if(!d){R.render(scene,cam);return;}
/* indoor +z (the open veranda) faces the campus centre; position and view map 1:1 to the world */
const th=Math.atan2(-d.X,-d.Z);turn.setFromAxisAngle(Y,th);at.set(d.X+Math.sin(th)*8,scene==cor?9:0,d.Z+Math.cos(th)*8);
c2.copy(cam);c2.far=1500;c2.updateProjectionMatrix();
c2.position.set(cam.position.x,0,cam.position.z).applyQuaternion(turn).add(at);c2.position.y+=cam.position.y;c2.quaternion.premultiply(turn);
sky.position.copy(c2.position);stars.position.copy(c2.position);for(const m of[sunM,moonM])m.position.copy(m.userData.d).multiplyScalar(1100).add(c2.position);
const visible=me.visible,clear=R.autoClear;me.visible=false;R.autoClear=true;R.render(out,c2);me.visible=visible;R.autoClear=false;R.clearDepth();R.render(scene,cam);R.autoClear=clear;};}
/* uploaded 3D models, served from public/models/<key>.glb (streamed after campus is revealed) */
{
campusBuilt.then(()=>Promise.all([import('three/addons/loaders/GLTFLoader.js'),import('three/addons/utils/SkeletonUtils.js'),import('three/addons/libs/meshopt_decoder.module.js')])).then(async([{GLTFLoader},SU,{MeshoptDecoder}])=>{
await MeshoptDecoder.ready;
const L=new GLTFLoader();L.setMeshoptDecoder(MeshoptDecoder);
const load=k=>new Promise(res=>{L.load('models/'+k+'.glb',g=>{modelProgress(k,-1);res(g);},ev=>modelProgress(k,ev.loaded||0),e=>{console.warn(k,e);modelProgress(k,-1);res(null);});});
const mix=[],make=(g,h,clip)=>{const s=SU.clone(g.scene),b=new T.Box3().setFromObject(g.scene),k=h/(b.max.y-b.min.y),w=new T.Group();s.scale.multiplyScalar(k);s.position.y=-b.min.y*k;s.traverse(o=>o.frustumCulled=false);w.add(s);
let m=null;const c=clip&&g.animations.find(a=>a.name==clip);if(c){m=new T.AnimationMixer(s);m.clipAction(c).play();m.update(Math.random()*2);mix.push([m,w]);}w.userData.m=m;out.add(w);return w;};
const near=(n,r0=6)=>{const[,px,pz]=PLACES.find(p=>p[0]==n);for(let r=r0;r<50;r++)for(let a=0;a<6.28;a+=.3){const x=px+Math.sin(a)*r,z=pz+Math.cos(a)*r;if(spot(x,z,1))return[x,z];}return[-25,-7];};
const[cat,aide,walker,tram,drone_,kelp,grass,coolman,people,students]=await Promise.all(['cat','aide','walker','tram','drone','kelp','grass','coolman','people','students'].map(k=>k=='aide'||k=='walker'||k=='students'?null:load(k)));
/* size a model by its true (skinned) bounds: h metres tall, standing on y=0, centred in x and z */
const fitH=(root,h)=>{root.updateMatrixWorld(true);const b=new T.Box3(),t=new T.Box3();root.traverse(o=>{if(!o.isMesh)return;if(o.isSkinnedMesh){o.skeleton.update();o.computeBoundingBox();t.copy(o.boundingBox);}else{o.geometry.computeBoundingBox();t.copy(o.geometry.boundingBox);}b.union(t.applyMatrix4(o.matrixWorld));});
const k=h/(b.max.y-b.min.y);root.scale.multiplyScalar(k);root.position.set(-(b.min.x+b.max.x)/2*k,-b.min.y*k,-(b.min.z+b.max.z)/2*k);return b.getSize(new V3_()).multiplyScalar(k);};
const put=(g,h)=>{const s=SU.clone(g.scene),w=new T.Group();s.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false;});w.userData.size=fitH(s,h);w.add(s);return w;};
/* walk cycle for a rigged model that ships without animation clips: swing hips, knees, shoulders and elbows about the body's side axis */
const rigHuman=(w,root)=>{root.updateMatrixWorld(true);const X=new V3_(1,0,0),Z=new V3_(0,0,1),q=new T.Quaternion(),pw=new T.Quaternion();
const MX={thigh_l:'LeftUpLeg',thigh_r:'RightUpLeg',calf_l:'LeftLeg',calf_r:'RightLeg',upperarm_l:'LeftArm',upperarm_r:'RightArm',lowerarm_l:'LeftForeArm',lowerarm_r:'RightForeArm'};
const J0=n=>{let b=null;root.traverse(o=>{if(!b&&o.isBone&&o.name.startsWith(n))b=o;});return b;};
const J=n=>{const b=J0(n)||J0(MX[n])||J0('mixamorig'+MX[n]);if(!b)return null;b.parent.getWorldQuaternion(pw).invert();return{b,rest:b.quaternion.clone(),x:X.clone().applyQuaternion(pw),z:Z.clone().applyQuaternion(pw)};};
const set=(j,ax,az=0)=>{if(!j)return;j.b.quaternion.copy(j.rest);if(az)j.b.quaternion.premultiply(q.setFromAxisAngle(j.z,az));if(ax)j.b.quaternion.premultiply(q.setFromAxisAngle(j.x,ax));};
const mx=!J0('thigh_l'),A=mx?1.33:.62,tL=J('thigh_l'),tR=J('thigh_r'),cL=J('calf_l'),cR=J('calf_r'),aL=J('upperarm_l'),aR=J('upperarm_r'),eL=J('lowerarm_l'),eR=J('lowerarm_r');let ph=0,amp=0;
return(sp,dt)=>{const run=cl((sp-3)/2,0,1),want=sp<.15?0:.42+.3*run;amp+=(want-amp)*Math.min(1,dt*8);ph+=dt*(4.2+sp*1.15);const sn=Math.sin(ph),cs=Math.cos(ph),k=amp*(1.1+run*.5);
set(tL,-sn*amp);set(tR,sn*amp);set(cL,Math.max(0,cs)*k);set(cR,Math.max(0,-cs)*k);
set(aL,sn*amp*.8,-A);set(aR,-sn*amp*.8,A);
if(jumpY>0||land>0){const tuck=jumpY>0?(jumpVel>0?1:.2):0,cr=Math.sin(land*Math.PI),th=-(tuck*.9+cr*.6),kn=tuck*1.4+cr*1.1;set(tL,th);set(tR,th);set(cL,kn);set(cR,kn);set(aL,0,-A+tuck*.45);set(aR,0,A-tuck*.45);}set(eL,-(.12+amp*(.5+run)));set(eR,-(.12+amp*(.5+run)));w.position.y=Math.abs(sn)*.035*amp-Math.sin(land*Math.PI)*.16;
if(riding){set(tL,-1.4);set(tR,-1.4);set(cL,1.35);set(cR,1.35);set(aL,-.95,-.5);set(aR,-.95,.5);set(eL,-.35);set(eR,-.35);w.position.y=0;}else if(performance.now()<talkUntil&&sp<.15){const t=performance.now()/1000;set(aR,-.45+Math.sin(t*3)*.15,A-.15);set(eR,-1.1+Math.sin(t*7)*.35);set(aL,-.2,-A+.1);set(eL,-.6+Math.sin(t*5+2)*.25);}};};
const decor=[],cats=[],lawns=[],fa={},fw=new V3_(),last=new V3_();let fly=null,fm=null,fc=null;
if(walker){ /* player, plus the seated bench students */
model=new T.Group();const s=SU.clone(walker.scene);s.traverse(o=>o.frustumCulled=false);const b=new T.Box3().setFromObject(walker.scene),k=1.75/(b.max.y-b.min.y);s.scale.multiplyScalar(k);model.add(s);mixer=new T.AnimationMixer(s);groundIK=createGroundIK(T,s);acts={};cur=null;
for(const[n,c]of[['idle','Idle'],['walk','Walk'],['run','Run']]){const a=walker.animations.find(a=>a.name==c);if(a)acts[n]=mixer.clipAction(a);}
$('#cg').add(new Option('3D Walker'));$('#cg').value='3D Walker';dress();
for(const e of extra.filter(e=>e.sit&&e.bench)){const w=make(walker,1.75,'SitIdle');w.position.copy(e.m.position);w.rotation.copy(e.m.rotation);out.remove(e.m);e.m=w;}}
const staticHero=(key,src,H,label,pos)=>{const g=put(src,H);let ph=0,amp=0;const u={uPh:{value:0},uAmp:{value:0},uTuck:{value:0},uTalk:{value:0}};
/* static mesh without bones: bend the legs in the vertex shader, in the character's own space */
g.updateMatrixWorld(true);g.traverse(o=>{if(!o.isMesh)return;const M={value:o.matrixWorld.clone()},Mi={value:o.matrixWorld.clone().invert()};
const patch=m=>{m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u,{uM:M,uMi:Mi});sh.vertexShader='uniform float uPh,uAmp,uTuck,uTalk;uniform mat4 uM,uMi;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
{vec3 p=(uM*vec4(transformed,1.)).xyz;float hip=.82,k=clamp((hip-p.y)/hip,0.,1.)*(1.-smoothstep(.22,.3,abs(p.x)));
float ph=uPh+3.14159*smoothstep(-.035,.035,p.x);
p.z+=sin(ph)*.2*k*uAmp;p.y+=max(0.,cos(ph))*.08*k*k*uAmp;
p.x+=sin(uPh)*.025*uAmp*(1.-smoothstep(.1,.5,abs(p.y-hip)));
float arm=smoothstep(.2,.3,abs(p.x))*(1.-smoothstep(1.,1.4,p.y))*step(.6,p.y);
p.z-=sin(ph)*.12*arm*uAmp;p.z+=arm*uTalk*.18;p.y+=arm*uTalk*(.12+.05*sin(uPh*4.+p.x*9.));
p.y+=k*uTuck*.28;p.z+=k*uTuck*.12;
transformed=(uMi*vec4(p,1.)).xyz;}`);};m.customProgramCacheKey=()=>'hasinaWalk';return m;};
o.material=patch(o.material.clone());o.customDepthMaterial=patch(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}));o.frustumCulled=false;});
heroes[key]={g,u,step:(sp,dt)=>{const moving=sp>.15;amp+=((moving?Math.min(1,.55+sp*.12):0)-amp)*Math.min(1,dt*8);ph+=dt*(moving?3+sp*1.5:1.8);u.uTuck.value=jumpY>0&&jumpVel>0?1:0;u.uTalk.value=performance.now()<talkUntil&&!moving?1:0;u.uPh.value=ph;u.uAmp.value=amp;
g.position.y=Math.abs(Math.sin(ph))*.03*amp;g.rotation.x=amp*Math.min(.14,sp*.022);g.rotation.z=Math.sin(ph)*.025*amp;g.scale.y=1+(moving?0:Math.sin(ph)*.005)-Math.sin(land*Math.PI)*.12;}};$('#cg').add(new Option(label,key),pos);};
if(coolman){const g=put(coolman,1.75),mx=new T.AnimationMixer(g.children[0]),act={};
for(const c of coolman.animations){for(const t of c.tracks)if(/Hips.*\.position/.test(t.name)){const v=t.values;for(let i=3;i<v.length;i+=3){v[i]=v[0];v[i+2]=v[2];}}act[c.name]=mx.clipAction(c);}
/* stand on the walk frame where the feet are closest together */
let rest=0;{const F={};g.traverse(o=>{const m=o.isBone&&o.name.match(/(Left|Right)Foot/);if(m&&!F[m[1]])F[m[1]]=o;});const w=act.walking.play(),A=new V3_(),B=new V3_();let best=1e9;
for(let i=0;i<40&&F.Left&&F.Right;i++){w.time=w.getClip().duration*i/40;mx.update(0);g.updateMatrixWorld(true);const d=F.Left.getWorldPosition(A).distanceTo(F.Right.getWorldPosition(B));if(d<best){best=d;rest=w.time;}}w.stop();}
const sit=rigHuman(g,g.children[0]),footIK=createGroundIK(T,g.children[0]);
let cur=null;heroes.Messi={g,step:(sp,dt)=>{if(riding){mx.stopAllAction();cur=null;g.position.y=-.2;g.scale.y=1;sit(0,dt);return;}g.position.y=0;const air=jumpY>0,still=!air&&sp<=.15,talk=still&&performance.now()<talkUntil,a=(talk&&act.shakehand)||act.walking;
if(a!==cur){a.reset().fadeIn(.2).play();cur?.fadeOut(.2);cur=a;}const hold=air||(still&&!talk);if(hold)a.time=air?a.getClip().duration*.25:rest;a.timeScale=hold?0:talk?1:Math.max(.8,sp/1.6);g.scale.y=1-Math.sin(land*Math.PI)*.12;mx.update(dt);if(!air&&mode=='walk')footIK(me.position.y);}};
heroes.Messi.step(0,.016);$('#cg').add(new Option('Cool Man','Messi'),0);}
 
if(coolman){$('#cg').value='Messi';dress();}
if(aide){const[x,z]=near('Admin'),w=make(aide,1.7,'CheckFile');w.position.set(x,0,z);trunks.push([x,z]);extra.push({m:w,sit:1});}
if(cat)for(const n of['Library','Admin','Shaheed Minar']){const[x,z]=near(n,8),w=make(cat,.55);w.position.set(x,0,z);cats.push({w,x,z,a:Math.random()*6,t:0});}
if(tram){const g=new T.Group(),w=make(tram,3.1,'WheelRoll');g.add(w);out.add(g);cars.push({g,type:'tram',path:routes[0],L:routes[0].getLength(),s:routes[0].getLength()*.93,v:7});}
if(drone_){fly=put(drone_,.75);out.add(fly);const sc=fly.children[0];fm=new T.AnimationMixer(sc);for(const c of drone_.animations)fa[c.name]=fm.clipAction(c);fly.visible=false;}
if(grass){tufts.removeFromParent();let src;grass.scene.traverse(o=>{if(o.isMesh)src=o.geometry;});
/* thinned copies: keep every nth blade (connected piece) of the model */
const P_=src.attributes.position,ix=src.index.array,par=[],key={},find=i=>{while(par[i]!=i)i=par[i]=par[par[i]];return i;};
for(let i=0;i<P_.count;i++){par[i]=i;const k=[P_.getX(i),P_.getY(i),P_.getZ(i)].map(v=>v.toFixed(3)).join();if(k in key)par[find(i)]=find(key[k]);else key[k]=i;}
for(let i=0;i<ix.length;i+=3){par[find(ix[i+1])]=find(ix[i]);par[find(ix[i+2])]=find(ix[i]);}
const ids=new Map();for(let i=0;i<P_.count;i++){const r=find(i);if(!ids.has(r))ids.set(r,ids.size);}
const thin=n=>{if(ids.size<n*3)n=1;const out_=[];for(let i=0;i<ix.length;i+=3)if(ids.get(find(ix[i]))%n==0)out_.push(ix[i],ix[i+1],ix[i+2]);const g=new T.BufferGeometry();for(const k of['position','normal','color'])g.setAttribute(k,src.attributes[k]);g.setIndex(out_);return g;};
const field=new Set();{const[ax,az]=P(320,455),[bx,bz]=P(345,700),todo_=[[Math.round((ax+bx)/2),Math.round((az+bz)/2)]];while(todo_.length){const[x,z]=todo_.pop(),k=x+','+z;if(field.has(k)||((x+27)/30)**2+((z+9)/48)**2>1||onWalk(x,z,0)||onLine(x,z,0))continue;field.add(k);todo_.push([x+1,z],[x-1,z],[x,z+1],[x,z-1]);}}
const inField=(x,z)=>lawn(x,z)&&z<28||[[0,0],[1.4,0],[-1.4,0],[0,1.4],[0,-1.4]].some(([i,j])=>field.has(Math.round(x+i)+','+Math.round(z+j)));
const near_=thin(2),farG=thin(10),gmat=surface(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),true),cells={},o4=new T.Object3D();
for(let x=-190;x<190;x+=1.9)for(let z=-190;z<190;z+=1.9){const X=x+Math.random()*.6,Z=z+Math.random()*.6;if(!inField(X,Z)&&inside(X,Z)&&free(X,Z,.8)&&!onLine(X,Z,1)&&!onWalk(X,Z,1.1))(cells[Math.floor(X/24)+','+Math.floor(Z/24)]??=[]).push([X,Z]);}
for(const l of Object.values(cells)){l.sort(()=>Math.random()-.5);const pair=[near_,farG].map(g=>{const m=new T.InstancedMesh(g,gmat,l.length);l.forEach(([x,z],i)=>{o4.position.set(x,-.04,z);o4.rotation.y=Math.random()*6.28;o4.scale.set(1,.55+Math.random()*.3,1);o4.updateMatrix();m.setMatrixAt(i,o4.matrix);});m.computeBoundingSphere();m.receiveShadow=true;out.add(m);return m;});
lawns.push({pair,n:l.length,x:l.reduce((s,p)=>s+p[0],0)/l.length,z:l.reduce((s,p)=>s+p[1],0)/l.length});}}
if(kelp){const[,fx,fz]=PLACES.find(p=>p[0]=='Fountain');for(let i=0;i<6;i++){const w=make(kelp,1.1,'Idle');w.position.set(fx+Math.cos(i*1.05)*1.8,.55,fz+Math.sin(i*1.05)*1.8);decor.push(w);}}
/* waving national flag: 10:6, red disc radius 1/5 of length, centre 9/20 from the hoist */
const flagTex=(()=>{const c=document.createElement('canvas');c.width=500;c.height=300;const g=c.getContext('2d');g.fillStyle='#006a4e';g.fillRect(0,0,500,300);g.fillStyle='#f42a41';g.beginPath();g.arc(225,150,100,0,7);g.fill();const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;})();
const cloth=createCloth();const fg=new T.PlaneGeometry(3.5,2.1,cloth.columns,cloth.rows);fg.attributes.position.array.set(cloth.positions);
const flag=new T.Mesh(fg,new T.MeshLambertMaterial({map:flagTex,side:T.DoubleSide,emissive:'#333',emissiveMap:flagTex}));
{const[x0,z0]=P(668,500),a=131*Math.PI/180,u=.75,v=21;flag.position.set(x0+u*Math.cos(a)+v*Math.sin(a),10.7,z0-u*Math.sin(a)+v*Math.cos(a));flag.rotation.y=a;out.add(flag);}
let clothNormals=0;const wave=dt=>{fg.attributes.position.array.set(cloth.step(dt,uWind.value));fg.attributes.position.needsUpdate=true;if((clothNormals+=dt)>.067){clothNormals=0;fg.computeVertexNormals();}};

/* cricket pitch: on the walkway in front of the Library */
{const g=new T.Group();g.position.set(-43.6,.27,-20.8);g.rotation.y=.17;
part(g,G,'#d8b277',3.4,.06,20);/* clay strip */
for(const e of[-1,1]){const z=e*8;for(const dz of[0,-e*1.4])part(g,G,'#ffffff',3.2,.02,.14,0,.04,z+dz);for(const x of[-1.1,1.1])part(g,G,'#ffffff',.12,.02,2,x,.04,z-e*.5);
for(const x of[-.24,0,.24])part(g,G,'#ffe14d',.11,1.15,.11,x,.6,z);for(const x of[-.12,.12])part(g,G,'#e0301e',.26,.09,.13,x,1.22,z);}
out.add(g);window.__pitch=g.position;}

/* macaws and crows in the sky */
const[macaw,crow,calico,ginger,van,fiat,acU,student]=await Promise.all(['macaw','crow','calico','ginger','car','fiat','ac','student'].map(k=>k=='car'||k=='fiat'?null:load(k)));const[bmw88,bmw09,bmw1m,pulsar,bus,pc]=await Promise.all(['bmw88','bmw09','bmw1m','pulsar','bus','pc'].map(k=>k=='bmw09'||k=='bmw1m'?null:load(k)));pcModel=pc;
/* the van and the Fiat replace the box cars on the road, and keep driving */
if(bus){/* the college bus, parked beside the main gate, clear of the road */
const m=put(bus,3.1);let z=m.userData.size;if(z.x>z.z){m.rotation.y=Math.PI/2;z={x:z.z,z:z.x};}
const g=new T.Group();g.add(m);
const gap=(x,y)=>Math.min(...way.slice(1).map((b,i)=>{const a=way[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a[0]-dx*t,y-a[1]-dz*t);}));
const at=v=>[gate.x+gate.ex*23+gate.nx*v,gate.z+gate.ez*23+gate.nz*v];let v=4;for(const q of[4,5,6,3,7,2.5])if(gap(...at(q))>6){v=q;break;}
const[bx,bz]=at(v);g.position.set(bx,0,bz);g.rotation.y=Math.atan2(gate.ex,gate.ez);
const c=document.createElement('canvas');c.width=1024;c.height=128;const q=c.getContext('2d');q.fillStyle='#fff';q.fillRect(0,0,1024,128);q.fillStyle='#0b4f8a';q.font='700 60px "Hind Siliguri",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText('MYMENSINGH ENGINEERING COLLEGE',512,66,990);
const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
for(const side of[-1,1]){const L=Math.min(z.z*.85,7),b=new T.Mesh(new T.PlaneGeometry(L,L/8),new T.MeshBasicMaterial({map:tx}));b.position.set(side*(z.x/2+.06),1.35,0);b.rotation.y=side*Math.PI/2;g.add(b);}
out.add(g);solid(bx,bz,z.x,z.z,g.rotation.y);window.__bus={x:bx,z:bz,nx:gate.nx,nz:gate.nz,v,w:z.x,len:z.z};}
Promise.all(['pickup','cng'].map(load)).then(([pickup,cng])=>{
/* [model, height in metres]; CNG appears often, as on a real Bangladeshi road */
const fleet=[[cng,1.8],[bmw88,1.45],[pickup,2.9],[cng,1.8],[pulsar,1.15]].filter(f=>f[0]);
if(!fleet.length)return;let n=0;routes.slice(0,2).forEach((path,r)=>{const L=path.getLength(),count=r?2:3;
for(let i=0;i<count;i++){const[src,h]=fleet[n++%fleet.length],m=put(src,h),z=m.userData.size;if(z.x>z.z)m.rotation.y=Math.PI/2;const g=new T.Group();g.add(m);out.add(g);cars.push({g,path,L,v:r?8:10,s:L*i/count});}});});
/* laptop students sitting around campus */

/* AC outdoor units bracketed to the end walls of the largest buildings */
if(acU){const big=architecturalBuildings.map(m=>{m.geometry.computeBoundingBox();const b=m.geometry.boundingBox;return{m,w:b.max.x-b.min.x,h:b.max.y-b.min.y,d:b.max.z-b.min.z};}).filter(b=>b.h>7&&b.w>10&&b.d>6).sort((a,b)=>b.w*b.d-a.w*a.d).slice(0,6);
big.forEach(({m,w,h,d},i)=>{const sg=i%2?1:-1,u=put(acU,.9);m.updateMatrixWorld(true);u.position.copy(m.localToWorld(new V3_(sg*(w/2+u.userData.size.z/2),-h/2+3.2,sg*d/4)));m.getWorldQuaternion(u.quaternion);u.rotateY(sg*Math.PI/2);out.add(u);decor.push(u);});window.__ac=big.map((b,i)=>decor[decor.length-big.length+i].position);}
if(macaw||crow)birds.removeFromParent();
const flyers=[],hallCats=[];
const player=(g,w)=>{const m=new T.AnimationMixer(w.children[0]),a={};for(const c of g.animations)a[c.name]=m.clipAction(c);let cur_=null;return{m,play(n){if(a[n]&&a[n]!=cur_){cur_?.fadeOut(.3);cur_=a[n].reset().fadeIn(.3).play();}}};};
for(const g of[macaw,crow])if(g)for(let i=0;i<1;i++){const w=make(g,.9),p=player(g,w);p.play('Fly');p.m.update(Math.random()*2);flyers.push({w,p,r:18+Math.random()*55,h:14+Math.random()*16,a:Math.random()*6.28,v:(i%2?1:-1)*(5+Math.random()*3)});}
/* one cat in front of each boys' hall */
[[calico,'Muktijoddha Hall'],[ginger,'Amar Ekushey Hall']].forEach(([g,hall])=>{if(!g)return;const[,px,pz]=PLACES.find(p=>p[0]==hall),to=Math.atan2(-px,-pz);let at_=null;
for(let r=8;r<40&&!at_;r++)for(let i=0;i<9&&!at_;i++){const a=to+(i%2?1:-1)*Math.ceil(i/2)*.2,x=px+Math.sin(a)*r,z=pz+Math.cos(a)*r;if(spot(x,z,1.5))at_=[x,z];}
if(!at_)return;const w=make(g,.7),p=player(g,w);w.position.set(at_[0],.07,at_[1]);w.rotation.y=to;p.play('SitIdle');hallCats.push({w,p,t:4,i:0});});

/* feet on the ground: raycast the surface, and lift by any dip in the walk clips */
const ray=new T.Raycaster(),down=new V3_(0,-1,0),floor=out.children.filter(o=>o.isMesh&&(o.isInstancedMesh?o.geometry==geo.box||o.geometry==geo.hex:/Plane|Shape/.test(o.geometry.type)));
let gy=0,gt=0;const ground_=dt=>{if(scene!=out){const U=scene.userData;if(!U.hf){gy=0;return 0;}const h=U.hf(pl.x,pl.z);if(h!=null)U.y=h;return gy=U.y;}if((gt-=dt)<0){gt=.08;ray.set(new V3_(pl.x,.9,pl.z),down);ray.far=1.4;const h=ray.intersectObjects(floor,false)[0];gt_=h?h.point.y:0;}gy+=(gt_-gy)*Math.min(1,dt*14);return gy;};let gt_=0;
if(model&&mixer){let low=0;const sm=[];model.traverse(o=>{if(o.isSkinnedMesh)sm.push(o);});for(const a of Object.values(acts)){a.reset().play();for(let i=0;i<10;i++){mixer.setTime(a.getClip().duration*i/10);model.updateMatrixWorld(true);for(const s of sm){s.skeleton.update();s.computeBoundingBox();low=Math.min(low,new T.Box3().copy(s.boundingBox).applyMatrix4(s.matrixWorld).min.y-model.getWorldPosition(new V3_()).y);}}a.stop();}mixer.setTime(0);cur=null;model.children[0].position.y-=Math.max(low,-.25);}
let ft_=0;/* real people: static low-poly models, walked by a small vertex shader */
var folk=[],populate=(people,students,sitter)=>{
const split=(src,re)=>{const map={};if(!src)return[];src.scene.updateMatrixWorld(true);src.scene.traverse(o=>{if(!o.isMesh)return;const m=(o.name+' '+o.parent.name).match(re);if(m)(map[m[1]]||=[]).push(o);});return Object.values(map);};
const human=(meshes,arm)=>{const w=new T.Group(),inner=new T.Group();for(const o of meshes){const c=new T.Mesh(o.geometry,o.material.clone());o.matrixWorld.decompose(c.position,c.quaternion,c.scale);inner.add(c);}
const b=new T.Box3().setFromObject(inner),k=1.7/(b.max.y-b.min.y),mid=b.getCenter(new V3_());inner.scale.setScalar(k);inner.position.set(-mid.x*k,-b.min.y*k,-mid.z*k);w.add(inner);w.updateMatrixWorld(true);
const u={uPh:{value:0},uAmp:{value:0},uArm:{value:arm}};
for(const c of inner.children){const M={value:c.matrixWorld.clone()},Mi={value:c.matrixWorld.clone().invert()};c.frustumCulled=false;c.material.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u,{uM:M,uMi:Mi});sh.vertexShader='uniform float uPh,uAmp,uArm;uniform mat4 uM,uMi;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
{vec3 p=(uM*vec4(transformed,1.)).xyz;float sd=p.x<0.?-1.:1.,arm=smoothstep(.19,.26,abs(p.x))*step(.65,p.y),ph=uPh+(sd>0.?3.14159:0.);
float a=-sd*uArm*arm;vec2 o=vec2(sd*.19,1.4),d=p.xy-o;p.xy=o+mat2(cos(a),sin(a),-sin(a),cos(a))*d;p.z-=sin(ph)*uAmp*.22*arm*(1.4-min(p.y,1.4));
float g_=min(uAmp,1.);vec2 t=vec2(.28*g_*sin(ph),-(.8-.05*g_)+.14*g_*max(0.,cos(ph)));float bend=2.*acos(min(length(t),.8)/.8),hipA=atan(t.x,-t.y)+bend*.5;
float w=smoothstep(1.,.82,p.y)*(1.-arm),sh_=smoothstep(.55,.45,p.y);vec2 hp=vec2(0.,.9),kn=vec2(0.,-.4),r=vec2(p.z,p.y)-hp;
float a1=-bend*sh_*w;vec2 q_=r-kn;r=kn+vec2(q_.x*cos(a1)-q_.y*sin(a1),q_.x*sin(a1)+q_.y*cos(a1));float a2=hipA*w;r=vec2(r.x*cos(a2)-r.y*sin(a2),r.x*sin(a2)+r.y*cos(a2));
p.z=hp.x+r.x;p.y=hp.y+r.y-.05*g_;transformed=(uMi*vec4(p,1.)).xyz;}`);};c.material.customProgramCacheKey=()=>'folk';}
return{g:w,u};};
const S=[],P=split(people,/NPC_?(\d+)/);
const put_=(h,x,z,speed,area)=>{h.g.position.set(x,0,z);h.g.rotation.y=Math.random()*6.28;out.add(h.g);folk.push({...h,speed,area,ph:Math.random()*6});};
Promise.all([2,3,4,5,6,10,11,12,13,1].map(n=>load('s'+n))).then(L_=>{const meshes=g=>{const a=[];if(g){g.scene.updateMatrixWorld(true);g.scene.traverse(o=>{if(o.isMesh)a.push(o);});}return a;};
const group=L_.pop();for(const g of L_){const a=meshes(g);if(a.length)S.push(a);}if(!S.length)return;
/* a few friends standing and chatting */
if(group){const a=meshes(group),m=put(group,1.75);for(const[x,z]of[[-38,-8],[5,18]]){const w=new T.Group();w.add(m.clone());w.position.set(x,0,z);out.add(w);trunks.push([x,z]);}}
[...S,...S.slice(0,6)].forEach(m=>{for(let n=0;n<200;n++){const x=-25+(Math.random()-.5)*90,z=-7+(Math.random()-.5)*100;if(inside(x,z)&&free(x,z,1)){put_(human(m,0),x,z,1.1,true);break;}}});
let j=0;for(const e of[...npcs,...extra])if(!(e.bench&&sitter))e.m.add(human(S[j++%S.length],0).g);
});
/* townspeople keep to the verge outside, walking, running or working on the spot */
P.forEach((m,i)=>{for(let n=0;n<200;n++){const k=(Math.random()*(way.length-1))|0,a=way[k],b=way[k+1],t=Math.random(),sd=i%2?1:-1,L=Math.hypot(b[0]-a[0],b[1]-a[1]),x=a[0]+(b[0]-a[0])*t+(b[1]-a[1])/L*7*sd,z=a[1]+(b[1]-a[1])*t-(b[0]-a[0])/L*7*sd;if(!inside(x,z)&&free(x,z,1)){put_(human(m,1.3),x,z,[1.2,0,3,1][i%4],false);break;}}});
/* students replace the seated and standing figures; a policeman stands guard */
let j=0;for(const e of[...npcs,...extra]){if(e.bench&&sitter){const c=sitter.scene.clone(true),b=new T.Box3().setFromObject(c),k=1/(b.max.y-b.min.y);c.scale.multiplyScalar(k);c.position.y=.02;e.m.add(c);}}
gp[0]=gate.x+gate.ex*8.5+gate.nx*3.5;gp[1]=gate.z+gate.ez*8.5+gate.nz*3.5;guard.position.set(gp[0],0,gp[1]);guard.rotation.y+=Math.PI;
if(P.length){const cop=human(P[7%P.length],1.3);guard.clear();guard.add(cop.g);}};
const roam=dt=>{for(const f of folk){const p=f.g.position;f.g.visible=cam.position.distanceTo(p)<150;if(!f.g.visible)continue;
if(f.speed){const nx=p.x+Math.sin(f.g.rotation.y)*f.speed*dt,nz=p.z+Math.cos(f.g.rotation.y)*f.speed*dt;if(free(nx,nz,.6)&&inside(nx,nz)==f.area){p.x=nx;p.z=nz;}else f.g.rotation.y+=2+Math.random()*2;}
f.ph+=dt*(f.speed?3+f.speed*1.8:3);f.u.uPh.value=f.ph;f.u.uAmp.value=f.speed?(f.speed>2?1.3:.8):.08;}};
var bikeBtn=null,bike=null,bx_=0,bz_=0;
const ride=dt=>{if(!bikeBtn)return;bikeBtn.hidden=mode!='walk'||scene!=out||(!riding&&Math.hypot(pl.x-bike.position.x,pl.z-bike.position.z)>5);if(bikeBtn.hidden&&riding){riding=false;bikeBtn.textContent='🏍 Ride bike';const[x,z]=bike.userData.park;bike.position.set(x,0,z);}
if(riding){const dx=pl.x-bx_,dz=pl.z-bz_,d=Math.hypot(dx,dz);if(d>.001&&d<2){if(canStand(pl.x+dx*2.5,pl.z+dz*2.5)){pl.x+=dx*2.5;pl.z+=dz*2.5;}me.rotation.y=Math.atan2(dx,dz);}
bike.position.set(pl.x,me.position.y,pl.z);bike.rotation.y=me.rotation.y;}bx_=pl.x;bz_=pl.z;};
var extraLoop=dt=>{roam(dt);if(performance.now()<talkUntil){const t=performance.now()/1000;
if(friend)friend.m.traverse(o=>{if(o.isBone&&/fore.?arm|lower.?arm/i.test(o.name))o.rotation.x+=-.7+Math.sin(t*7+(/r/i.test(o.name.slice(-3))?2:0))*.35;});}ft_+=dt;wave(dt);radar(dt);feet();
const flyFar=[90,165,260][qs.selectedIndex],catFar=[60,105,170][qs.selectedIndex];
for(const f of flyers){f.a+=f.v/f.r*dt;const s=Math.sign(f.v);f.w.position.set(Math.cos(f.a)*f.r,f.h+Math.sin(ft_+f.r)*1.5,Math.sin(f.a)*f.r);f.w.rotation.y=Math.atan2(-Math.sin(f.a)*s,Math.cos(f.a)*s);const d=cam.position.distanceTo(f.w.position);f.w.visible=(qs.selectedIndex>0||f.r<40)&&d<flyFar;if(f.w.visible){f.p.play(Math.sin(ft_*.4+f.r)>.6?'Glide':'Fly');f.p.m.update(dt);}}
for(const c of hallCats){const d=cam.position.distanceTo(c.w.position);c.w.visible=d<catFar;if((c.t-=dt)<0){c.t=5+Math.random()*4;c.p.play(['SitIdle','Groom','LieIdle','LookAround','Idle'][++c.i%5]);}if(c.w.visible&&d<90)c.p.m.update(dt);}
if(mode=='walk'){const h=ground_(dt);
if(jumpVel||jumpY){jumpVel-=GRAVITY*dt;jumpY+=jumpVel*dt;if(jumpY<=0){jumpY=jumpVel=0;land=1;}}
land=Math.max(0,land-dt*5);me.position.y=h+jumpY;ride(dt);cam.position.y+=h+jumpY-Math.sin(land*Math.PI)*.09;}};
window.__f={lib:V["Library"].slice(1,3),P:P(125,470),flyers,hallCats,flag,me,pl};
let t=0;const before=upgrade;upgrade=dt=>{before(dt);t+=dt;extraLoop(dt);
const q=qs.selectedIndex,catFar=[60,105,170][q],grassFar=[0,95,165][q];
for(const w of decor)w.visible=q>0&&cam.position.distanceTo(w.position)<(q>1?220:100);
for(const[m,w]of mix)if(w.visible&&cam.position.distanceTo(w.position)<90)m.update(dt);
if(fly){const film_=mode=='drone';fly.visible=scene==out&&(film_||q>0);if(fly.visible){if(film_){cam.getWorldDirection(fw);fly.position.copy(cam.position).addScaledVector(fw,10);fly.position.y-=2.6-Math.sin(t*2)*.15;fly.rotation.set(0,Math.atan2(fw.x,fw.z),drone.bank*1.8+Math.sin(t*.8)*.08);}
else{const a=t*.1;fly.position.set(-25+Math.cos(a)*30,20+Math.sin(t*.7)*.8,-7+Math.sin(a)*44);fly.rotation.set(0,Math.atan2(-Math.sin(a)*30,Math.cos(a)*44),.05);}
const sp=last.distanceTo(cam.position)/Math.max(dt,.001);last.copy(cam.position);const want=(sp<5&&fa.Idle)||fa.Fly||fa.hover;if(want!=fc){fc?.fadeOut(.4);want.reset().fadeIn(.4).play();fc=want;}fm.update(dt);}}
for(const g of lawns){const d=Math.hypot(cam.position.x-g.x,cam.position.z-g.z,cam.position.y),showG=q>0&&d<grassFar,nr=showG&&d<[0,30,48][q];g.pair[0].visible=nr;g.pair[1].visible=showG&&!nr;if(showG)for(const m of g.pair)m.count=Math.ceil(g.n*[.3,.7,1][q]);}
for(const c of cats){const d=cam.position.distanceTo(c.w.position);c.w.visible=d<catFar;if((c.t-=dt)<0){c.t=2+Math.random()*4;c.a=Math.random()*6.28;c.go=Math.random()<.65;}
if(!c.go||!c.w.visible)continue;const x=c.w.position.x+Math.sin(c.a)*dt*.7,z=c.w.position.z+Math.cos(c.a)*dt*.7;if(canStand(x,z)&&Math.hypot(x-c.x,z-c.z)<9){c.w.position.set(x,Math.abs(Math.sin(t*9))*.03,z);c.w.rotation.y=c.a;}else c.t=0;}};
populate(people,students,student);load('minar').then(g=>{if(!g||!minarAt)return;g.scene.updateMatrixWorld(true);const big=[];g.scene.traverse(o=>{if(!o.isMesh)return;const q=new T.Box3().setFromObject(o).getSize(new V3_());if(Math.max(q.x,q.z)>20)big.push(o);});for(const o of big)o.removeFromParent();
const m=put(g,6.5),z=m.userData.size,w=new T.Group();const inner=new T.Group();inner.add(m);const box_=()=>{inner.updateMatrixWorld(true);return new T.Box3().setFromObject(inner);};
let b=box_();if(b.max.z-b.min.z>b.max.x-b.min.x){inner.rotation.y=Math.PI/2;b=box_();}
{/* the tallest part leans towards the front */let top=0,n=0;const v=new V3_(),mid=b.getCenter(new V3_());inner.traverse(o=>{if(!o.isMesh)return;const q=o.geometry.attributes.position;for(let k=0;k<q.count;k++){v.fromBufferAttribute(q,k).applyMatrix4(o.matrixWorld);if(v.y>b.max.y-(b.max.y-b.min.y)*.04){top+=v.z-mid.z;n++;}}});
if(n&&top<0){inner.rotation.y+=Math.PI;b=box_();}}
const k=10/(b.max.x-b.min.x),c=b.getCenter(new V3_());inner.scale.setScalar(k);inner.position.set(-c.x*k,-b.min.y*k,-c.z*k);w.add(inner);
const H_=(b.max.y-b.min.y)*k,sun=new T.Mesh(new T.CircleGeometry(1.7,40),new T.MeshBasicMaterial({color:'#d42a20',side:T.DoubleSide}));sun.position.set(0,H_*.62,-(b.max.z-b.min.z)*k/2-.25);w.add(sun);
w.position.set(minarAt[0],1.42,minarAt[1]);w.rotation.y=-Math.PI*.75;out.add(w);window.__minar=w;});for(const o of[...$("#cg").options])if(o.value=="Boy"||o.value=="Girl")o.remove();
{const pts=[[-25,-30],[-45,-5],[-43,30],[-10,45],[20,35],[35,5],[25,-40],[10,-75],[40,-100],[70,-130],[20,-140],[-25,-80]].map(([x,z],i)=>new V3_(x,6+(i*5)%13,z));
const ring=pts.map(q=>{const m=new T.Mesh(new T.TorusGeometry(3,.3,8,28),new T.MeshBasicMaterial({color:'#ffd23f'}));m.position.copy(q);m.visible=false;out.add(m);return m;});
const drone=new T.Group(),bx=(w,h,d,c,x=0,z=0)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color:c}));m.position.set(x,0,z);drone.add(m);return m;};
bx(.6,.2,.8,'#222831');const rotors=[[-.6,-.6],[.6,-.6],[-.6,.6],[.6,.6]].map(([x,z])=>bx(.7,.03,.08,'#d42a20',x,z));drone.visible=false;out.add(drone);
const keys={},G={on:false,i:0,t:0,yaw:0,p:new V3_()};
const hud=document.body.appendChild(document.createElement('div'));hud.style.cssText='position:fixed;inset:0;z-index:20;pointer-events:none;display:none;font:700 15px "Hind Siliguri",sans-serif';
const info=hud.appendChild(document.createElement('div'));info.style.cssText='position:absolute;top:90px;left:50%;transform:translateX(-50%);background:#0b1f2acc;color:#fff;padding:8px 14px;border-radius:12px;white-space:nowrap';
const key=(label,code,css)=>{const b=hud.appendChild(document.createElement('button'));b.textContent=label;b.style.cssText='position:absolute;width:62px;height:62px;border-radius:50%;border:0;background:#fffd;font-size:22px;pointer-events:auto;touch-action:none;'+css;
b.onpointerdown=e=>{e.preventDefault();keys[code]=1;};b.onpointerup=b.onpointercancel=b.onpointerleave=()=>keys[code]=0;};
const bt='calc(env(safe-area-inset-bottom,0px) + ';
key('▲','KeyW','left:76px;bottom:'+bt+'100px)');key('▼','KeyS','left:76px;bottom:'+bt+'20px)');key('◀','KeyA','left:10px;bottom:'+bt+'60px)');key('▶','KeyD','left:142px;bottom:'+bt+'60px)');
key('⤒','Space','right:20px;bottom:'+bt+'100px)');key('⤓','ShiftLeft','right:20px;bottom:'+bt+'20px)');
const stop=()=>{G.on=false;hud.style.display='none';drone.visible=false;for(const r of ring)r.visible=false;cam.position.copy(G.cam);cam.quaternion.copy(G.q);};
const quit=hud.appendChild(document.createElement('button'));quit.textContent='✕ Exit';quit.style.cssText='position:absolute;top:90px;right:10px;pointer-events:auto;border:0;border-radius:10px;padding:8px 12px';quit.onclick=stop;
const start=()=>{if(scene!=out){alert('আগে building থেকে বের হন');return;}G.on=true;G.i=0;G.t=0;G.yaw=0;G.p.set(-25,8,-5);G.cam=cam.position.clone();G.q=cam.quaternion.clone();hud.style.display='';drone.visible=true;};
addEventListener('keydown',e=>{keys[e.code]=1;});addEventListener('keyup',e=>{keys[e.code]=0;});
const b=document.createElement('button');b.textContent='🎮 Drone Game';b.style.cssText='position:fixed;right:12px;top:calc(214px + env(safe-area-inset-top,0px));z-index:6;border:0;border-radius:18px;padding:9px 13px;background:#ffd23f;font:700 13px "Hind Siliguri",sans-serif';b.onclick=start;document.body.appendChild(b);
/* TV-style broadcast layer */
const el_=css=>{const d=hud.appendChild(document.createElement('div'));d.style.cssText='position:absolute;color:#fff;'+css;return d;};
const live=el_('top:12px;left:12px;background:#d4141c;padding:3px 10px;border-radius:4px;font-size:13px');live.textContent='● LIVE · MEC DRONE GRAND PRIX';
const tele=el_('top:40px;left:12px;background:linear-gradient(90deg,#000c,#0006);border-left:4px solid #ffd23f;padding:6px 14px;font:700 14px monospace;white-space:pre');
const split=el_('top:150px;left:50%;transform:translateX(-50%);font-size:26px;text-shadow:0 2px 8px #000;white-space:nowrap');
el_('inset:0;box-shadow:inset 0 0 110px #0009;z-index:-1');info.style.top='112px';quit.style.top='12px';
const views=['CHASE CAM','FPV CAM','TV CAM'];let view=0,splitT=0;
const camB=hud.appendChild(document.createElement('button'));camB.style.cssText='position:absolute;top:56px;right:10px;pointer-events:auto;border:0;border-radius:10px;padding:8px 12px;background:#ffd23f;font-weight:700';camB.onclick=()=>view=(view+1)%3;
const fmt=t=>`${String(t/60|0).padStart(2,'0')}:${(t%60).toFixed(2).padStart(5,'0')}`,tv=new V3_();
let last=performance.now(),was=false,mix=null;const prev=draw;draw=()=>{const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;b.hidden=G.on;
const d3=fly||drone;
if(G.on){if(!was){was=true;/* clear the screen for the broadcast */
G.hid=[...document.body.children].filter(e=>e!==hud&&e!==R.domElement&&!e.contains(R.domElement)&&e.style.visibility!='hidden');for(const e of G.hid)e.style.visibility='hidden';setTime(11);G.v=0;G.bank=0;G.fov=cam.fov;G.best=0;try{G.best=+localStorage.getItem('mecDroneBest')||0;}catch(e){}
if(fly&&drone_.animations.length){mix=new T.AnimationMixer(fly.children[0]);for(const c of drone_.animations)mix.clipAction(c).play();}}
const k=(a,c)=>(keys[a]?1:0)-(keys[c]?1:0),turn=k('KeyA','KeyD'),done=G.i>=pts.length;
G.v+=(k('KeyW','KeyS')*28-G.v)*Math.min(1,dt*1.6);G.bank+=(turn*.45-G.bank)*Math.min(1,dt*5);G.yaw+=turn*1.9*dt;
const sx=-Math.sin(G.yaw),sz=-Math.cos(G.yaw);G.p.x+=sx*G.v*dt;G.p.z+=sz*G.v*dt;G.p.y=Math.max(2,Math.min(60,G.p.y+((keys.Space?1:0)-(keys.ShiftLeft?1:0))*10*dt));
if(!done){G.t+=dt;if(G.p.distanceTo(pts[G.i])<3.8){G.i++;splitT=1.6;split.textContent=`GATE ${G.i}  ${fmt(G.t)}`;
if(G.i==pts.length&&(!G.best||G.t<G.best)){G.best=G.t;split.textContent='🏆 NEW RECORD';try{localStorage.setItem('mecDroneBest',G.t);}catch(e){}}}}
split.style.opacity=(splitT-=dt)>0?1:0;
ring.forEach((r,i)=>{r.visible=i>=G.i&&i<G.i+3;r.material.color.set(i==G.i?'#ffd23f':'#39d2ff');r.lookAt(G.p.x,r.position.y,G.p.z);r.scale.setScalar(i==G.i?1+Math.sin(now/150)*.06:1);});
d3.visible=view!=1;d3.position.copy(G.p);d3.rotation.set(G.v*.008,G.yaw+Math.PI,-G.bank,'YXZ');if(mix)mix.update(dt*3);
if(view==0){cam.position.set(G.p.x-sx*5,G.p.y+1.8,G.p.z-sz*5);cam.lookAt(G.p.x+sx*5,G.p.y,G.p.z+sz*5);cam.rotateZ(G.bank*.4);}
else if(view==1){cam.position.copy(G.p);cam.lookAt(G.p.x+sx,G.p.y-.08,G.p.z+sz);cam.rotateZ(G.bank);}
else{const q=pts[Math.min(G.i,pts.length-1)];tv.set(q.x+9,q.y+5,q.z+9);cam.position.copy(tv);cam.lookAt(G.p);}
cam.fov=view==2?Math.max(22,60-tv.distanceTo(G.p)):66+Math.abs(G.v)*.7;cam.updateProjectionMatrix();
camB.textContent='🎥 '+views[view];
tele.textContent=`SAMIN  ${fmt(G.t)}\n${String(Math.abs(G.v*3.6)|0).padStart(3,' ')} km/h  ALT ${G.p.y.toFixed(0)}m\nGATE ${G.i}/${pts.length}  BEST ${G.best?fmt(G.best):'--'}`;
const q=pts[G.i];info.textContent=q?`${G.p.distanceTo(q).toFixed(0)} m ${q.y>G.p.y+2?'▲':q.y<G.p.y-2?'▼':'●'}`:`🏁 FINISH ${fmt(G.t)}`;}
else if(was){was=false;for(const e of G.hid)e.style.visibility='';setTime(hour);mix=null;cam.fov=G.fov;cam.updateProjectionMatrix();d3.visible=false;}
prev();};window.__game=G;}
load('honda').then(g=>{if(!g)return;const m=put(g,1.15),z=m.userData.size;bike=new T.Group();if(z&&z.x>z.z)m.rotation.y=Math.PI/2;bike.add(m);const hd=doors.find(d=>d&&d.key=='Amar Ekushey Hall');let park=[-21,-30];
if(hd)for(const[ox,oz]of[[2.8,0],[-2.8,0],[0,2.8],[0,-2.8],[4,4],[-4,-4]])if(canStand(hd.X+ox,hd.Z+oz)){park=[hd.X+ox,hd.Z+oz];break;}
bike.userData.park=park;bike.position.set(park[0],0,park[1]);out.add(bike);
bikeBtn=document.body.appendChild(document.createElement('button'));bikeBtn.textContent='🏍 Ride bike';bikeBtn.style.cssText='position:fixed;right:12px;top:calc(260px + env(safe-area-inset-top,0px));z-index:6;border:0;border-radius:18px;padding:9px 13px;background:#fff;font:700 13px "Hind Siliguri",sans-serif';
bikeBtn.onclick=()=>{riding=!riding;bikeBtn.textContent=riding?'🚶 Get off':'🏍 Ride bike';if(!riding){const[x,z]=bike.userData.park;bike.position.set(x,0,z);}bx_=pl.x;bz_=pl.z;};window.__bike=bikeBtn;});
window.__m={folk,lawns,cam,ctl,cats,extra,fly,cars,decor,ok:[cat,aide,walker,tram,drone_,kelp,grass,macaw,crow,calico,ginger,coolman,people,students,van,fiat,acU,student].map(Boolean),heroes};});}
/* multi-storey interiors modelled on the MEC photos; built on entry, disposed on exit */
{const H=3.6,hud=document.createElement('div'),card=document.createElement('div');
const sty='position:fixed;left:50%;transform:translateX(-50%);z-index:5;background:#fffe;color:#111;border-radius:10px;padding:6px 12px;font:13px system-ui;text-align:center;max-width:80vw;pointer-events:none;';
hud.style.cssText=sty+'top:calc(10px + env(safe-area-inset-top,0px));font-weight:600';card.style.cssText=sty+'bottom:calc(182px + env(safe-area-inset-bottom,0px))';hud.hidden=card.hidden=true;document.body.append(hud,card);
let built=null;const winM=new T.MeshBasicMaterial({color:'#bfe0f7'}),lampM=new T.MeshBasicMaterial({color:'#fff4c8'});
const build=d=>{const F=d.floors,hall=d.hall,admin=d.key=='Admin',s=new T.Scene(),floors=[],obs=[],fans=[];
const U=s.userData={b:[15,7],y:0,ob:[]};s.background=null;const hm=new T.HemisphereLight('#fff','#8a7a66',1.8),dl=new T.DirectionalLight('#fff',1);dl.position.set(3,6,9);s.add(hm,dl);

for(let k=0;k<F;k++){const g=new T.Group(),bag=new Map(),ob=[],o=new T.Object3D(),Y=k*H;s.add(g);floors.push(g);obs.push(ob);
const a=(c,x,y,z,w,h,e,rx=0,ry=0,rz=0)=>{o.position.set(x,Y+y,z);o.scale.set(w,h,e);o.rotation.set(rx,ry,rz);o.updateMatrix();(bag.get(c)||bag.set(c,[]).get(c)).push(o.matrix.clone());};
const wall=(x,z,w,e,c='#eee9dc')=>{a(c,x,H/2,z,w,H,e);a(hall?'#d8d4c8':'#222',x,.1,z,w+.03,.2,e+.03);ob.push([x,z,w/2,e/2]);};
const solid=(x,z,w,e)=>ob.push([x,z,w/2,e/2]);
/* slab, roof */
a(admin?'#f5f4ef':hall?'#b9b6ad':'#e8e6de',-3,-.1,0,24,.2,14);a(hall?'#b9b6ad':'#e8e6de',9.5,-.1,4,1,.2,6);if(!k){a('#b9b6ad',12.5,-.1,0,5,.2,14);}
for(let x=-14;x<9;x+=1)a('#a8a59c',x,.004,0,.015,.004,14);for(let z=-6.5;z<7;z+=1)a('#a8a59c',-3,.005,z,24,.004,.015);
if(k==F-1){{/* terrace with an open stair well and 1.1 m parapets */
a('#c9c5ba',-3,H-.1,0,24,.2,14);a('#c9c5ba',9.5,H-.1,4,1,.2,6);a('#c9c5ba',12,H-.1,-3,6,.2,8);
for(const z of[-7,7])a('#eee9dc',0,H+.55,z,30,1.1,.25);for(const x of[-15,15])a('#eee9dc',x,H+.55,0,.25,1.1,14);}}
/* close the stairwell front and back */
a('#eee9dc',12,.5,6.9,6,1,.25);a('#eee9dc',12,H-.2,6.9,6,.4,.3);a(hall?'#eee9dc':'#6e3b34',15,H/2,6.85,.4,H,.35);a(hall?'#eee9dc':'#6e3b34',-15,H/2,6.95,.45,H,.45);
for(let x=9.3;x<15;x+=.3)a('#5c4038',x,2.1,6.92,.04,2.2,.04);for(const y of[1.6,2.3,3])a('#5c4038',12,y,6.92,6,.04,.04);
/* Real opening in the stair landing, not a painted sky panel. */
a('#eee9dc',12,.55,-7,6,1.1,.25);a('#eee9dc',12,3.15,-7,6,.9,.25);for(const x of[9.75,14.25])a('#eee9dc',x,1.9,-7,1.5,1.6,.25);solid(12,-7,6,.25);for(let x=10.5;x<=13.5;x+=.5)a('#4e5559',x,1.9,-6.9,.045,1.6,.045);
wall(-15,0,.25,14);for(let y=1.25;y<3.1;y+=.3)a('#5c4038',-3,y,6.92,24,.025,.025);for(let x=-15;x<9;x+=4)a('#6e2a28',x+.65,2.1,6.84,.8,2.2,.05);
if(admin&&!k){/* ground floor lobby, from the photos */
/* Retracted collapsible gate keeps the central passage clear. */
for(let z=1.2;z<7;z+=.18){a('#14151a',-10.5,2.85,z,.05,.7,.03);if(z<2.3||z>5.9)a('#14151a',-10.5,1.25,z,.08,2.5,.04);}a('#14151a',-10.5,2.5,4,.1,.08,6);a('#14151a',-10.5,3.2,4,.1,.08,6);for(const z of[1.6,6.5])for(let i=0;i<5;i++){a('#22252a',-10.5,1.35,z+i*.07,.06,2.6,.04,Math.PI/12);a('#22252a',-10.5,1.35,z+i*.07,.06,2.6,.04,-Math.PI/12);}
a('#111111',-7,3,4,.15,.45,1.4);a('#35ff7a',-7.09,3,4,.02,.18,1);a('#0b0b0d',-4,2.7,4,.12,.8,1.4);
a('#c81e1e',-6,.55,6.45,.6,1.1,.55);a('#8c1d1d',-11.6,.02,4,1.6,.03,2.6);
a('#8b5a33',-5,.95,1.6,2.6,.07,.8);for(const x of[-6.2,-3.8])a('#55705f',x,.47,1.6,.07,.95,.7);
a('#7a4a2a',-9,1.9,1.16,1.8,1.2,.08);a('#1f4d36',-9,1.9,1.21,1.6,1,.03);for(const x of[-9.4,-8.6])a('#f4f1e8',x,1.95,1.24,.45,.6,.02);
for(const x of[-9.8,-2.5]){a('#8a3b25',x,.2,6.4,.4,.4,.4);a('#2f6b2c',x,.75,6.4,.35,.7,.35);}}wall(9,-2.75,.2,8.5);wall(15,0,.25,14);a('#eee9dc',12,H/2,1,6,H,.2);solid(12,-3,6,8);
/* stairs: two flights and a half landing */
{for(let i=0;i<10;i++){const x=10.15+i*.3,rise=(i+1)*.18;a('#a9a59a',x,rise-.14,5.5,.32,.28,3);a('#a9a59a',13-.15-i*.3,H/2+rise-.14,2.5,.32,.28,3);
a(admin?'#bac3c8':'#444',x,rise+.45,4,.05,.9,.05);a(admin?'#bac3c8':'#444',13-.15-i*.3,H/2+rise+.45,4,.05,.9,.05);}
a('#a9a59a',14,H/2-.1,4,2,.2,6);a(admin?'#c3cbd0':'#5b3a1c',11.5,H/4+.9,4,3.5,.08,.1,0,0,.54);a(admin?'#c3cbd0':'#5b3a1c',11.5,H*.75+.9,4,3.5,.08,.1,0,0,-.54);a('lamp',14.8,H/2+2.4,4,.1,.2,1);}
solid(11.5,4,3,.1);
/* open side: hall veranda or grilled academic corridor */
a('#eee9dc',-3,.5,6.9,24,1,.2);a('#eee9dc',-3,H-.2,6.9,24,.4,.3);for(let x=-15;x<=9;x+=4)a(hall?'#eee9dc':'#6e3b34',x,H/2,6.85,.4,H,.35);
if(hall){a('#eee9dc',-3,1.15,6.9,24,.12,.3);for(let x=-14;x<9;x+=2.4){a(['#22262e','#8a2a2a','#5a5040','#1d3557'][(x+14+k)%4|0],x,1.55,6.3,.5,.9,.05);}a('#111',-3,2.75,6.4,24,.025,.025);}
else for(let x=-15;x<9;x+=.3)a('#5c4038',x,2.1,6.92,.04,2.2,.04);if(!hall)for(const y of[1.6,2.3,3])a('#5c4038',-3,y,6.92,24,.04,.04);
for(let x=-13;x<9;x+=8)a('lamp',x,H-.45,5.2,1,.08,.12);
for(let r=0;r<3;r++){const c=-11+r*8,type=hall?'Student Room':['Classroom',d.lab,r==2&&k%2?'Faculty Room':'Classroom'][(r+k)%3];
/* front wall with doorway */
wall(c-2.4,3.5,3.2,.2);wall(c+2.4,3.5,3.2,.2);a('#eee9dc',c,H-.35,3.5,1.6,.7,.2);for(let i=0;i<5;i++)a(hall?'#7d6c58':'#5b2e1f',c,2.4+i*.11,3.62,1.5,.05,.05);
const dc=hall?'#9d9488':'#5f8796';for(const q of[-1,1]){a(dc,c+q*.82,1.15,3.05,.07,2.3,.78);a('#333',c+q*.77,1.1,2.8,.04,.06,.3);}
/* front windows: black frames with paper (hall), brown shutters (academic) */
for(const x of[c-2.4,c+2.4]){a(hall?'#1c1815':'#6a2f20',x,1.7,3.62,1.9,1.5,.06);for(let i=0;i<4;i++)for(let j=0;j<3;j++)a(hall?((i*5+j*3+k)%4?'#cfcabd':'#222'):'#2b2420',x-.69+i*.46,1.25+j*.45,3.66,.34,.36,.02);}
if(r)wall(c-4,-1.75,.2,10.5);
/* back windows show the sky */
for(const x of[c-2,c+2]){/* No opaque glass: the outdoor render remains visible through the opening. */for(let i=-1;i<=1;i+=.4)a('#777',x+i,1.9,-6.84,.04,1.5,.02);a('#777',x,1.9,-6.84,2,.04,.02);}
/* Sill, lintel and piers leave two genuinely open rear windows. */
a('#eee9dc',c,.55,-7,8,1.1,.25);a('#eee9dc',c,3.15,-7,8,.9,.25);for(const x of[c-3.5,c,c+3.5])a('#eee9dc',x,1.9,-7,x==c?2:1,1.6,.25);solid(c,-7,8,.25);a('#d9d5ca',c,H-.2,-2,8,.35,.4);
if(hall){a('lamp',c,H-.5,0,.16,.22,.16);
for(const[x,z,col]of[[c-3,-5,'#7a1f2b'],[c+3,-5,'#4a5a2a'],[c-3,-.3,'#3a2436']]){a('#6b4424',x,.35,z,1.5,.2,2.4);a(col,x,.52,z,1.4,.16,2.2);a('#ddd5c5',x,.66,z-.85,.9,.14,.4);solid(x,z,1.5,2.4);}
for(const x of[c-.8,c+.8]){a('#8a5a30',x,.76,-6.3,1.3,.07,.7);for(const q of[-.55,.55])a('#8a5a30',x+q,.37,-6.3,.08,.74,.6);a('#8a5a30',x,1.3,-6.6,1.2,.05,.25);for(let i=0;i<5;i++)a(['#a33','#247','#2a6','#c93','#ddd'][i],x-.4+i*.17,1.48,-6.6,.12,.3,.2);a('#5b3a1c',x,.48,-5.55,.5,.07,.5);a('#5b3a1c',x,.82,-5.3,.5,.6,.06);solid(x,-6.1,1.3,1.1);}
for(const x of[c-2.05,c+2.05])for(let i=-.5;i<=.5;i+=.2)a('#7a2631',x+(i<0?-1.15:1.15),1.95,-6.72,.28,1.8,.05,0,i*3%1);
for(let i=0;i<8;i++)a(i%2?'#7fa8d8':'#93b8e2',c+1.6+i*.3,1.35,-2.4,.3,2,.06,0,i%2?.3:-.3);
a('#5b2e18',c+3.4,1.3,-.2,.8,2.6,2);solid(c+3.4,-.2,.8,2);for(let i=0;i<4;i++)a(['#222','#d8d2c4','#1f3a30','#4a3020'][i],c+3.4,2.85,-.9+i*.45,.6,.45,.4);
a('#b08858',c-2.6,.45,4,1,.9,.45);for(let i=0;i<6;i++)a(i%3?'#1b1b1d':'#d8d8d8',c-1.4+i*.27,.05,3.95+(i%2)*.2,.11,.07,.3,0,i*.4-1);solid(c-2.6,4,1,.45);
}else{a('lamp',c,2.95,-6.82,1.2,.08,.08);const f=new T.Group();part(f,G,'#cfcabc',.3,.12,.3,0,0,0);for(let i=0;i<3;i++){const b=joint(f,0,0);b.rotation.y=i*2.09;part(b,G,'#b9b4a6',.85,.02,.16,.55,0,0);}f.position.set(c,Y+H-.65,-1);g.add(f);fans.push(f);a('#999',c,H-.35,-1,.04,.55,.04);
/* blackboard on the side wall */
a('#2a2a2a',c-3.88,1.9,-2,.04,1.5,3.6);a('#0c100e',c-3.85,1.9,-2,.04,1.3,3.4);
if(type=='Classroom')for(let i=0;i<4;i++)for(const z of[-4.8,-1.6,1]){const x=c-1.7+i*1.35;a('#5a3a28',x,.78,z,.65,.06,1.7,0,0,.13);a('#4a2e1f',x+.62,.45,z,.3,.06,1.7);for(const q of[-.78,.78]){a('#4a2e1f',x,.38,z+q,.55,.76,.07);a('#4a2e1f',x+.62,.22,z+q,.25,.44,.07);}solid(x+.15,z,.95,1.7);}
else if(type=='Faculty Room')for(const z of[-4.5,0]){a('#7a4a28',c,.76,z,1.8,.08,.9);a('#7a4a28',c,.38,z,1.6,.74,.08);a('#222',c+1.3,.5,z,.55,.1,.55);a('#222',c+1.55,.9,z,.08,.7,.55);a('#6b6f75',c+3.5,1,z,.6,2,1.4);solid(c,z,1.8,.9);solid(c+3.5,z,.6,1.4);}
else for(const x of[c-1.5,c+1.8])for(const z of[-4.6,-1.6,1.2]){a('#8b6b48',x,.76,z,1.8,.08,.9);for(const q of[-.8,.8])a('#555',x+q,.37,z,.08,.74,.8);solid(x,z,1.8,.9);
if(d.lab=='Computer Lab'){a('#151515',x,1.12,z-.2,.75,.48,.05);a('#3fa9e0',x,1.12,z-.17,.68,.4,.01);a('#222',x,.81,z+.2,.55,.03,.2);}
else if(d.lab=='Civil Lab'){a('#f4f1e8',x,.93,z,1.2,.03,.8,.3);a('#e8b21e',x+.7,1.05,z,.2,.25,.2);a('#444',x+.7,.86,z,.05,.2,.05);}
else{a('#2d3b45',x-.45,.98,z,.55,.35,.4);a('#35d07f',x-.45,1.02,z+.21,.3,.15,.01);for(let i=0;i<4;i++)a(['#c33','#e9b200','#26a','#2a6'][i],x+.1+i*.18,.85,z,.1,.1,.2);}}}}
for(const[c,l]of bag){const m=new T.InstancedMesh(G,c=='win'?winM:c=='lamp'?lampM:pmat(c),l.length);l.forEach((x,i)=>m.setMatrixAt(i,x));m.computeBoundingSphere();g.add(m);}}
U.hf=(x,z)=>{let best=null,e=.5;for(let k=0;k<F+1;k++){let c=k*H;if(x>10){if(k==F)break;c+=x>=13?H/2:z>=4?(x-10)/3*H/2:H-(x-10)/3*H/2;}const q=Math.abs(c-U.y);if(q<e){e=q;best=c;}}return best;};
if(pcModel&&(hall||/CSE/.test(d.key||d.name||'')))for(const g of floors)for(const x of[-12,-6,0,6]){const pcm=new T.Group(),mm=pcModel.scene.clone(true),bb=new T.Box3().setFromObject(mm),k=.6/(bb.max.y-bb.min.y),ct=bb.getCenter(new V3_());mm.scale.multiplyScalar(k);mm.position.sub(ct.multiplyScalar(k));mm.position.y+=.3;pcm.add(mm);pcm.position.set(x,.76+floors.indexOf(g)*H,-6.2);
const top=new T.Mesh(new T.BoxGeometry(1.5,.07,.8),pmat('#7a5234'));top.position.set(x,pcm.position.y-.04,-6.2);const leg=new T.Mesh(new T.BoxGeometry(1.3,.72,.6),pmat('#5d3f29'));leg.position.set(x,pcm.position.y-.43,-6.2);g.add(leg,top,pcm);}
/* Photo-inspired lobby signs use readable textures rather than coloured slabs. */
if(admin){U.owned=[];const plaque=(text,w,h,x,y,z,bg,fg)=>{const cv=document.createElement('canvas');cv.width=512;cv.height=128;const ctx=cv.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);ctx.fillStyle=fg;ctx.font='bold 54px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,64,490);const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));m.position.set(x,y,z);floors[0].add(m);U.owned.push(m);return{m,ctx,tex};};
const clock=plaque('18:08:22',1.8,.48,-8,2.95,3.65,'#080c0b','#38ff70');clock.m.name='Admin digital clock';U.clock=clock;
plaque('NOTICE BOARD',2.8,.75,-3,2.1,3.65,'#593a25','#f4ead7');for(let i=0;i<4;i++)plaque('MEC',.48,.5,-4+i*.65,1.55,3.66,'#f9f7ef','#222');
plaque('',1.8,1,-5.5,2.5,3.68,'#101216','#101216');
plaque('ADMIN OFFICE',1.5,.25,-11,2.8,3.67,'#472719','#f1e6d4');
for(const x of[-13,-9,-5,-1,3,7]){const shutter=new T.Mesh(new T.BoxGeometry(.55,2,.06),pmat('#792934'));shutter.position.set(x,2,6.65);floors[0].add(shutter);U.owned.push(shutter);}}
Object.assign(U,{floors,obs,fans,d,hm,dl,hall});U.ob=obs[0];return s;};

/* doors, info, directory */
const facts={'CSE Building':['CSE Academic Building',6,'Computer Lab'],'Civil Building':['Civil Engineering Building',6,'Civil Lab'],'EEE Building':['EEE Building',6,'Electrical Lab'],'Amar Ekushey Hall':['Amar Ekushey Hall',5],'Muktijoddha Hall':['Muktijoddha Hall',5],'Taramon Bibi Hall':['Taramon Bibi Hall',5]};
facts.Admin=['Administrative Building',3,'Admin offices'];
for(const[key,[title,n,lab]]of Object.entries(facts)){const[,px,pz]=PLACES.find(p=>p[0]==key);let d=doors.find(d=>d&&d.name==({'CSE Building':'Computer Lab','Civil Building':'Classroom','EEE Building':'Corridor'})[key]);
if(!d){for(let r=5;r<45&&!d;r++)for(let a=0;a<6.28;a+=.25){const X=px+Math.sin(a)*r,Z=pz+Math.cos(a)*r;if(spot(X,Z,1)){const m=new T.Mesh(new T.TorusGeometry(.9,.1,8,28),new T.MeshBasicMaterial({color:'#ffd23f'}));m.rotation.x=Math.PI/2;m.position.set(X,.3,Z);out.add(m);d={X,Z};doors.push(d);break;}}}
if(!d)continue;Object.assign(d,{key,name:title,floors:n,lab,hall:!lab,x:-13,z:5.2,yaw:-Math.PI/2,info:`<b>${title}</b><br>${n} floors (estimate from the 3D model)<br>${lab?'Classrooms, '+lab+', faculty rooms':'Student rooms, verandas, stairs'}`});
Object.defineProperty(d,'s',{configurable:true,get(){if(!built||built.userData.d!==d){built=build(d);setView(2);}return built;}});}
ui.insertAdjacentHTML('beforeend','<br>Go to <select id="bd"><option value="">Building directory…</option></select>');
for(const d of doors)if(d&&d.info)$('#bd').add(new Option(d.name,d.key));
$('#bd').onchange=e=>{const d=doors.find(d=>d&&d.key==e.target.value);e.target.value='';if(!d)return;back=null;go_(out,d.X+1.6,d.Z,Math.PI/2);ui.open=false;};
const prev=upgrade;upgrade=dt=>{prev(dt);const U=scene.userData;
if(mode=='walk'&&U.floors){const k=Math.max(0,Math.min(U.d.floors-1,Math.floor(U.y/H+.3)));U.ob=U.y>(U.d.floors-.5)*H?[]:U.obs[k];U.floors.forEach((g,i)=>g.visible=Math.abs(i-k)<2);for(const f of U.fans)f.rotation.y+=dt*7;
if(U.clock){const text=new Date().toLocaleTimeString('en-GB',{hour12:false});if(text!==U.clock.text){U.clock.text=text;U.clock.ctx.fillStyle='#080c0b';U.clock.ctx.fillRect(0,0,512,128);U.clock.ctx.fillStyle='#38ff70';U.clock.ctx.fillText(text,256,64,490);U.clock.tex.needsUpdate=true;}}
U.hm.intensity=1.9-night*.9;U.hm.color.set('#fff').lerp(sun.color,.5*(1-night));U.dl.color.copy(sun.color);U.dl.intensity=1.2*(1-night);winM.color.copy(sky.material.uniforms.b.value);lampM.color.set('#b9b6aa').lerp(new T.Color('#fff2c0'),night);
const r=Math.max(0,Math.min(2,Math.floor((pl.x+15)/8)));const type=pl.x>9?'Stairs':pl.z>3.5?'Corridor':U.hall?'Student Room':['Classroom',U.d.lab,r==2&&k%2?'Faculty Room':'Classroom'][(r+k)%3];
hud.textContent=`${U.d.name} · Floor ${k+1} / ${U.d.floors} · ${type}`;hud.hidden=false;}else hud.hidden=true;
const near=mode=='walk'&&scene==out&&doors.find(d=>d&&d.info&&Math.hypot(pl.x-d.X,pl.z-d.Z)<5);card.hidden=!near;if(near&&card.dataset.n!=near.name){card.dataset.n=near.name;card.innerHTML=near.info;}
if(built&&scene==out){for(const m of built.userData.owned||[]){m.geometry.dispose();if(m.material.map)m.material.map.dispose();if(m.material.isMeshBasicMaterial)m.material.dispose();}built.traverse(o=>{if(o.isInstancedMesh)o.dispose();});built=null;}};
window.__s={doors,go_,pl,can:(x,z)=>canStand(x,z),out,scene:()=>scene,roadsideShops,roads:lines,junctionRoad};}
/* optional UHD surface detail: generated on demand, nothing extra is downloaded */
{const phone=coarse,size=phone?1024:2048,btn=document.createElement('button');let on=false,made=[],busy=false;
const gen=kind=>{const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d'),R_=Math.random;g.fillStyle='#808080';g.fillRect(0,0,size,size);
const dots=(n,s,lo,hi)=>{for(let i=0;i<n;i++){const v=lo+R_()*(hi-lo)|0;g.fillStyle=`rgb(${v},${v},${v})`;g.fillRect(R_()*size,R_()*size,1+R_()*s,1+R_()*s);}},k=size/1024;
if(kind==1){for(let r=0;r<10;r++)for(let i=-1;i<5;i++){const v=108+R_()*44|0;g.fillStyle=`rgb(${v},${v},${v})`;g.fillRect((i+(r%2)*.5)*size/4+3*k,r*size/10+3*k,size/4-6*k,size/10-6*k);}dots(30000,3*k,85,170);}
else if(kind==2){dots(60000,5*k,60,200);dots(5000,16*k,70,190);g.strokeStyle='#444a';g.lineWidth=3*k;for(let i=0;i<=size;i+=size/4){g.beginPath();g.moveTo(i,0);g.lineTo(i,size);g.moveTo(0,i);g.lineTo(size,i);g.stroke();}
for(let i=0;i<8;i++){let x=R_()*size,y=R_()*size;g.lineWidth=2*k;g.beginPath();g.moveTo(x,y);for(let j=0;j<12;j++)g.lineTo(x+=(R_()-.3)*30*k,y+=(R_()-.5)*40*k);g.stroke();}}
else if(kind==3){for(let i=0;i<26000;i++){const x=R_()*size,y=R_()*size,v=70+R_()*130|0;g.strokeStyle=`rgb(${v},${v},${v})`;g.lineWidth=(1+R_()*2)*k;g.beginPath();g.moveTo(x,y);g.lineTo(x+(R_()-.5)*14*k,y-(6+R_()*16)*k);g.stroke();}}
else{dots(50000,3*k,108,150);for(let i=0;i<60;i++){const x=R_()*size,y=R_()*size,r=(20+R_()*90)*k,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,R_()<.6?'#5553':'#aaa3');q.addColorStop(1,'#8880');g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r);}
g.strokeStyle='#5556';g.lineWidth=k;for(let i=0;i<14;i++){let x=R_()*size,y=R_()*size;g.beginPath();g.moveTo(x,y);for(let j=0;j<8;j++)g.lineTo(x+=(R_()-.5)*30*k,y+=R_()*22*k);g.stroke();}}
for(let i=0;i<90;i++){const x=R_()*size,y=R_()*size,r=(30+R_()*110)*k,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,R_()<.5?'#2224':'#ddd4');q.addColorStop(1,'#8880');g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r);}
const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=R.capabilities.getMaxAnisotropy();return t;};
const set=v=>{on=v;uHD.value=v?1:0;
if(v){made=[0,1,2,3].map(gen);made.forEach((t,i)=>uTex[i].value=t);}else{uTex.forEach(u=>u.value=blank);made.forEach(t=>t.dispose());made=[];}
quality(qs.selectedIndex);if(v){R.setPixelRatio(Math.min(devicePixelRatio,phone?1.75:2.5));R.setSize(innerWidth,innerHeight);if(!phone){sun.shadow.mapSize.set(4096,4096);sun.shadow.map?.dispose();sun.shadow.map=null;}}
R.shadowMap.needsUpdate=true;btn.textContent=v?'✨ UHD: On':'✨ UHD: Off';btn.style.background=v?'#b6351f':'#fffd';btn.style.color=v?'#fff':'#111';};
btn.textContent='✨ UHD: Off';btn.style.cssText='position:fixed;left:12px;bottom:262px;z-index:5;border:0;border-radius:12px;padding:10px 12px;background:#fffd;color:#111;font:600 13px system-ui';
btn.onclick=()=>{if(busy)return;busy=true;btn.textContent='✨ Loading…';setTimeout(()=>{set(!on);busy=false;},60);};document.body.append(btn);
const prevQ=qs.onchange;qs.onchange=()=>{prevQ();if(on)set(false);};
uhdOff=()=>{if(!on)return false;set(false);return true;};
const prev=upgrade;upgrade=dt=>{prev(dt);btn.hidden=mode=='drone'||mode=='tour';};
window.__hd={btn,uTex,uHD};}
/* minimal interface: everything lives in one dropdown menu */
{const el=(t,a={},p)=>{const e=Object.assign(document.createElement(t),a);p&&p.append(e);return e;},q=s=>document.querySelector(s);
el('link',{rel:'stylesheet',href:'https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@300;400;600&display=swap'},document.head).onload=()=>document.fonts.load('600 40px "Hind Siliguri"').then(()=>labelList.forEach(paint));
el('style',{textContent:`body,button,select,#menu,#menu *{font-family:"Hind Siliguri",system-ui,sans-serif!important}
#hint{display:none!important}#top h1{font-weight:300;letter-spacing:.06em;font-size:17px!important}#top p{font-size:10px!important}#logo{width:40px!important;height:40px!important}
#mb{position:fixed;right:calc(12px + env(safe-area-inset-right,0px));top:calc(12px + env(safe-area-inset-top,0px));z-index:9;width:48px;height:48px;border:0;border-radius:50%;background:#fffe;color:#111;font-size:20px;box-shadow:0 2px 12px #0004}
#menu{position:fixed;right:calc(12px + env(safe-area-inset-right,0px));top:calc(68px + env(safe-area-inset-top,0px));z-index:9;width:min(290px,calc(100vw - 24px - env(safe-area-inset-right,0px) - env(safe-area-inset-left,0px)));max-height:calc(100dvh - 88px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));overflow:auto;box-sizing:border-box;padding:14px;border-radius:18px;background:#fffffff2;color:#222;box-shadow:0 10px 30px #0005;font-size:13px;display:flex;flex-direction:column;gap:10px}
#menu[hidden],#menu [hidden]{display:none!important}#menu small{letter-spacing:.14em;text-transform:uppercase;color:#888;font-size:10px}
#menu button,#menu select{min-height:40px;border:0;border-radius:10px;background:#f1f0ec;color:#222;box-shadow:none;font-size:13px}#menu button.on{background:#0b6b4a;color:#fff}
#menu #side{position:static!important;display:grid!important;grid-template-columns:repeat(5,1fr);gap:4px!important}#menu #side button{width:auto!important;height:50px!important;font-size:10px!important}
#menu #times{display:grid;grid-template-columns:1fr 1fr;gap:4px;background:none;box-shadow:none;padding:0}
#menu details{position:static!important;max-width:none!important;max-height:none!important;background:none!important;padding:0!important;line-height:2.3}#menu details input[type=file]{max-width:100%}
#views,#more{display:none!important}#menu #who,#menu #xwb{display:flex;gap:4px;flex-wrap:wrap;margin:0!important}#menu #who button,#menu #xwb button{flex:1}`},document.head);
const mb=el('button',{id:'mb',textContent:'☰',ariaLabel:'Menu'},document.body),menu=el('div',{id:'menu',hidden:true},document.body);
const head=t=>el('small',{textContent:t},menu),shut=()=>{menu.hidden=true;mb.textContent='☰';ctl.autoRotate=false;};
mb.onclick=()=>{menu.hidden=!menu.hidden;mb.textContent=menu.hidden?'☰':'✕';};
head('Explore');menu.append(q('#side'));q('#side').addEventListener('click',shut);
head('Places');const places=el('select',{},menu);places.add(new Option('Choose a view…',''));
const placeBtns=[...document.querySelectorAll('#views button,#more button')].filter(b=>b.textContent!='Other views');
placeBtns.forEach((b,i)=>places.add(new Option(b.textContent,i)));
places.onchange=()=>{if(places.value!==''){placeBtns[places.value].click();places.value='';shut();}};
const dir=q('#bd');if(dir){head('Buildings');menu.append(dir);dir.addEventListener('change',shut);}
head('Weather');menu.append(q('#xwb'));
{const b=el('button',{textContent:'🗺 Mini-map on/off'},menu);b.onclick=()=>{miniOn=!miniOn;};}
head('Time');menu.append(q('#times'));
for(const b of[vb,window.__hd.btn]){b.style.cssText='';menu.append(b);}
ui.style.cssText='';menu.append(ui);
const prev=upgrade;upgrade=dt=>{prev(dt);ui.style.display='';mb.hidden=mode=='drone';if(mb.hidden&&!menu.hidden)shut();window.__hd.btn.hidden=false;};
/* opening overview: slow orbit until the visitor touches anything */
ctl.autoRotate=true;ctl.autoRotateSpeed=.35;for(const n of['pointerdown','wheel','keydown'])addEventListener(n,()=>ctl.autoRotate=false,{capture:true,passive:true});
window.__ui={mb,menu,places};}
setTime(7);
const presentation=installPresentation(T,{out,cam,ctl,R,go,getMode:()=>mode,getScene:()=>scene,getPlayer:()=>pl,getQuality:()=>qs.selectedIndex,getTime:()=>hour,setTime:h=>{hour=target=Number(h);slider.value=hour;auto.checked=false;setTime(hour);timeB.forEach(b=>b.classList.toggle('on',Number(b.dataset.h)===hour));},buildings:architecturalBuildings});
const visualUpgrade=upgrade;upgrade=dt=>{visualUpgrade(dt);presentation.update(dt);};
window.__dbg={pl,me,npcs,lm,extra,uWet,uSnow};}
await ldStep(98,'Ready');
upgrade(0);draw();
ldDone();
window.__go=go;window.__ready=true;
