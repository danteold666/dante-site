/* Примірка на 3D-манекені. Без WebGL лишається плоский малюнок руки. */
(()=>{
if(!window.THREE||!window.MODEL)return;
const cv=$("stage3d");
let R;try{R=new THREE.WebGLRenderer({canvas:cv,antialias:true});}catch(e){return;}
R.setPixelRatio(Math.min(devicePixelRatio,2));R.outputEncoding=THREE.sRGBEncoding;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), lin=c=>new THREE.Color(c).convertSRGBToLinear(), Y=V(0,1,0);
const scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(30,.8,.05,60), ray=new THREE.Raycaster();
scene.background=new THREE.Color(0x171413);
scene.add(new THREE.HemisphereLight(0xfff1e6,0x2a1416,.66));
const key=new THREE.DirectionalLight(0xfff0e2,.7), rim=new THREE.DirectionalLight(0xd7263d,.35);
scene.add(key,key.target,rim);

// тіло
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
const base=Float32Array.from(new Int16Array(bytes(MODEL.v)),v=>v/10000);
const geo=new THREE.BufferGeometry();
geo.setAttribute("position",new THREE.BufferAttribute(base.slice(),3));
geo.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(MODEL.i)),1));
const skin=new THREE.MeshStandardMaterial({color:lin(0xcf9474),roughness:.6});
skin.onBeforeCompile=sh=>{
  sh.vertexShader="varying vec3 vObj;\n"+sh.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvObj=position;");
  sh.fragmentShader=`varying vec3 vObj;
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float nz(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 lin3(float r,float g,float b){return pow(vec3(r,g,b),vec3(2.2));}
`+sh.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
vec3 p=vObj;diffuseColor.rgb*=.92+.16*nz(p*38.);
float lip=1.-smoothstep(.8,1.1,length(vec2(p.x/.072,(p.y-2.012)/.024)));
if(p.z>.27)diffuseColor.rgb=mix(diffuseColor.rgb,lin3(.68,.42,.38),lip*.8);
float brow=1.-smoothstep(.7,1.2,length(vec2((abs(p.x)-.085)/.055,(p.y-2.178-.01*(1.-abs(abs(p.x)-.09)*18.))/.012)));
if(p.z>.27)diffuseColor.rgb=mix(diffuseColor.rgb,lin3(.17,.11,.08),brow*.85);
float top=2.325-smoothstep(.0,.26,.31-p.z)*.23;
diffuseColor.rgb=mix(diffuseColor.rgb,lin3(.15,.1,.08),smoothstep(top-.012,top+.014,p.y)*step(abs(p.x),.32));
if(p.y>-.05&&p.y<.56&&abs(p.x)<.62)diffuseColor.rgb=lin3(.09,.08,.08)*(.8+.4*nz(p*90.));`);
};
geo.computeVertexNormals();
const body=new THREE.Mesh(geo,skin);scene.add(body);
for(const e of MODEL.eyes)for(const[r,c,dz]of[[.031,0xe9e2dc,-.004],[.0125,0x4a3426,.0215],[.006,0x0c0807,.0305]]){
  const m=new THREE.Mesh(new THREE.SphereGeometry(r,20,14),new THREE.MeshStandardMaterial({color:lin(c),roughness:.15}));m.position.set(e[0],e[1],e[2]+dz);scene.add(m);}

// місця на тілі
const JOINT={shoulder:[.443,1.593,.039],elbow:[.827,1.13,.035],hand:[1.139,.855,.464],upperleg:[.292,.336,.033],knee:[.418,-.769,.085],ankle:[.58,-1.76,-.002]};
const joint=(n,side)=>V(JOINT[n][0]*side,JOINT[n][1],JOINT[n][2]);
const PARTS={};
for(const[k,side,tag]of[["R",-1," пр."],["L",1," лів."]]){
  PARTS["forearm"+k]={name:"Передпліччя"+tag,kind:"arm",limb:["elbow","hand"],side,t:.45,f:[side*.3,.35,1],size:.3,rad:.2,view:1.25};
  PARTS["shoulder"+k]={name:"Плече"+tag,kind:"arm",limb:["shoulder","elbow"],side,t:.55,f:[side,.25,.55],size:.34,rad:.24,view:1.35};
}
Object.assign(PARTS,{chest:{name:"Груди",c:[0,1.37],f:[0,0,1],size:.62,view:1.7},stomach:{name:"Живіт",c:[0,.86],f:[0,0,1],size:.5,view:1.55},back:{name:"Спина",c:[0,1.25],f:[0,0,-1],size:.76,view:2.1}});
for(const[k,side,tag]of[["R",-1," пр."],["L",1," лів."]]){
  PARTS["thigh"+k]={name:"Стегно"+tag,kind:"leg",limb:["upperleg","knee"],side,t:.55,f:[side*.3,0,1],size:.46,rad:.3,view:1.8};
  PARTS["calf"+k]={name:"Литка"+tag,kind:"leg",limb:["knee","ankle"],side,t:.38,f:[side*.15,0,-1],size:.38,rad:.26,view:1.6};
}

// товщина: розсуваємо вершини від осі руки чи ноги, з плавним переходом до тулуба
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const thick={arm:1,leg:1};
const LIMBS={arm:{chain:["shoulder","elbow","hand"],r0:.19,r1:.27,ramp:.3},leg:{chain:["upperleg","knee","ankle"],r0:.29,r1:.37,ramp:.35}};
const weights={};
for(const kind in LIMBS){
  const L=LIMBS[kind], n=base.length/3, list=weights[kind]=[];
  for(const side of[-1,1]){
    const J=L.chain.map(j=>joint(j,side)), segs=[[J[0],J[1]],[J[1],J[2]]].map(([a,b])=>({a,d:b.clone().sub(a),len:b.distanceTo(a)}));
    for(let i=0;i<n;i++){
      const p=V(base[i*3],base[i*3+1],base[i*3+2]); if(p.x*side<=0)continue;
      let best=null;
      segs.forEach((s,k)=>{
        const raw=p.clone().sub(s.a).dot(s.d)/(s.len*s.len), t=Math.min(1,Math.max(0,raw)), c=s.a.clone().addScaledVector(s.d,t), dist=p.distanceTo(c);
        if(!best||dist<best.dist)best={k,raw,c,dist};
      });
      let w=1-smooth(L.r0,L.r1,best.dist);
      if(best.k===0)w*=smooth(0,L.ramp,best.raw);        // плече та стегно плавно переходять у тулуб
      else w*=1-smooth(.82,1.08,best.raw);                // кисть і стопа лишаються як були
      if(w>.001)list.push([i,best.c,w,side]);
    }
  }
}
function reshape(){
  const pos=geo.attributes.position.array;pos.set(base);
  for(const kind in weights){
    const k=thick[kind]-1;if(!k)continue;
    for(const[i,c,w,side]of weights[kind]){
      const x=base[i*3],y=base[i*3+1],z=base[i*3+2],m=k*w;
      let nx=x+(x-c.x)*m; if(nx*side<.004)nx=side*Math.min(.004,x*side); // ноги не заходять одна в одну
      pos[i*3]=nx;pos[i*3+1]=y+(y-c.y)*m;pos[i*3+2]=z+(z-c.z)*m;
    }
  }
  geo.attributes.position.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
  for(const id in PARTS)delete PARTS[id].fr;
}

function frameOf(id){
  const s=PARTS[id];if(s.fr)return s.fr;
  const P=geo.attributes.position,f=V(...s.f).normalize();let up=V(0,1,0),C,A,d,s0,rad,len,k=1;
  if(s.limb){
    k=thick[s.kind];
    A=joint(s.limb[0],s.side);const B=joint(s.limb[1],s.side);d=B.clone().sub(A);len=d.length();s0=len*s.t;d.normalize();
    f.addScaledVector(d,-f.dot(d)).normalize();up=d.clone().negate();
    ray.set(A.clone().addScaledVector(d,s0).addScaledVector(f,.8),f.clone().negate());
    const h=ray.intersectObject(body)[0];rad=h?Math.max(.05,.8-h.distance):.11;
    C=A.clone().addScaledVector(d,s0).addScaledVector(f,rad);
  }else{
    up.addScaledVector(f,-up.dot(f)).normalize();ray.set(V(s.c[0]+.012,s.c[1],f.z*3),V(0,0,-f.z));
    const h=ray.intersectObject(body)[0];C=h?h.point:V(s.c[0],s.c[1],.25*f.z);
  }
  return s.fr={C,f,up,right:up.clone().cross(f),A,d,s0,rad,len,k};
}
// точка тіла → координати на поверхні обраного місця (вправо, вниз)
function surface(s,F,p){
  const q=p.clone();
  if(s.limb){
    q.sub(F.A);const a=q.dot(F.d);q.addScaledVector(F.d,-a);const th=Math.atan2(q.dot(F.right),q.dot(F.f));
    if(q.length()>s.rad*Math.max(1,F.k)||Math.abs(th)>2.9)return null;
    return[th*F.rad,a-F.s0];
  }
  q.sub(F.C);if(Math.abs(q.dot(F.f))>.4)return null;
  return[q.dot(F.right),-q.dot(F.up)];
}

// шар тату поверх шкіри
const inkCanvas=document.createElement("canvas");inkCanvas.width=inkCanvas.height=1024;
const tex=new THREE.CanvasTexture(inkCanvas);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=R.capabilities.getMaxAnisotropy();
const inkMat=new THREE.MeshStandardMaterial({map:tex,transparent:true,depthWrite:false,roughness:.55,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
const decal=new THREE.Mesh(new THREE.BufferGeometry(),inkMat);decal.renderOrder=2;scene.add(decal);

let part="forearmR", off=[0,0], yaw=0, queued=false;
const tattooSize=()=>PARTS[part].size*$("tsize").value/300;
function patch(){
  const s=PARTS[part],F=frameOf(part),P=geo.attributes.position,N=geo.attributes.normal,IDX=geo.index.array;
  const size=tattooSize(),a=$("trot").value*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a),seen=new Map(),q=V(),n=V();
  const map=i=>{
    if(seen.has(i))return seen.get(i);
    q.fromBufferAttribute(P,i);let r=surface(s,F,q);
    if(r&&!s.limb&&n.fromBufferAttribute(N,i).dot(F.f)<=.05)r=null;
    if(r){const x=r[0]-off[0],y=r[1]-off[1];r=[.5+(x*cos+y*sin)/size,.5+(y*cos-x*sin)/size];}
    seen.set(i,r);return r;
  };
  const pos=[],nor=[],uv=[];
  for(let t=0;t<IDX.length;t+=3){
    const tri=[IDX[t],IDX[t+1],IDX[t+2]],m=tri.map(map);if(m.some(x=>!x))continue;
    if([0,1].some(k=>m.every(x=>x[k]<0)||m.every(x=>x[k]>1)))continue;
    tri.forEach((i,k)=>{q.fromBufferAttribute(P,i);n.fromBufferAttribute(N,i);pos.push(q.x+n.x*.0025,q.y+n.y*.0025,q.z+n.z*.0025);nor.push(n.x,n.y,n.z);uv.push(m[k][0],1-m[k][1]);});
  }
  decal.geometry.dispose();const g=decal.geometry=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
}
function render(){
  const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
  const pr=R.getPixelRatio();
  if(cv.width!==Math.floor(w*pr)||cv.height!==Math.floor(h*pr)){R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();}
  const s=PARTS[part],F=frameOf(part),dir=F.f.clone().applyAxisAngle(Y,yaw);
  const dist=s.view/(2*Math.tan(cam.fov*Math.PI/360));
  cam.position.copy(F.C).addScaledVector(dir,dist);cam.lookAt(F.C);
  key.target.position.copy(F.C);key.position.copy(cam.position).add(V(-1,1.5,0));
  rim.position.copy(dir).negate().add(V(1.5,.5,0));
  inkMat.opacity=$("tink").value/100;
  R.render(scene,cam);
}
function update(rebuild=true){
  if(rebuild)patch();
  if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;render();});}
}

// ескіз у текстуру
function setInk(){
  const x=inkCanvas.getContext("2d");x.clearRect(0,0,1024,1024);
  if(ink.width)x.drawImage(ink,4,4,1016,1016);
  tex.needsUpdate=true;update(false);
}
addEventListener("inkchange",setInk);

// кнопки місця та товщина
function select(id,turn=true){
  if(turn)yaw=0;
  else yaw=Math.atan2(...(()=>{const d=cam.position.clone().sub(frameOf(id).C),f=frameOf(id).f;const a=Math.atan2(d.x,d.z)-Math.atan2(f.x,f.z);return[Math.sin(a),Math.cos(a)];})());
  part=id;off=[0,0];window.tattooPlace=PARTS[id].name;
  document.querySelectorAll("#parts button").forEach(b=>{const on=b.dataset.id===id;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on);});
  const kind=PARTS[id].kind;$("thickbox").hidden=!kind;
  if(kind){$("thickname").textContent=kind==="arm"?"Товщина рук":"Товщина ніг";$("thick").value=Math.round(thick[kind]*100);$("thickval").textContent=$("thick").value+"%";}
  update();
}
// стовпці: правий бік, лівий бік, тулуб
for(const id of["forearmR","forearmL","chest","shoulderR","shoulderL","stomach","thighR","thighL","back","calfR","calfL"]){
  const b=document.createElement("button");b.type="button";b.dataset.id=id;b.textContent=PARTS[id].name;
  b.onclick=()=>select(id);$("parts").append(b);
}
$("thick").oninput=()=>{const kind=PARTS[part].kind;thick[kind]=$("thick").value/100;$("thickval").textContent=$("thick").value+"%";reshape();update();};

// палець: по тату пересуває його, поза ним крутить манекен, дотик по іншому місцю обирає його
const hitBody=e=>{const r=cv.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},cam);return ray.intersectObject(body)[0];};
const hitSurface=e=>{const h=hitBody(e);return h?surface(PARTS[part],frameOf(part),h.point):null;};
const onTattoo=p=>p&&Math.hypot(p[0]-off[0],p[1]-off[1])<tattooSize()*.55;
let drag=null;
cv.addEventListener("touchstart",e=>{if(e.touches.length===1&&onTattoo(hitSurface(e.touches[0])))e.preventDefault();},{passive:false});
cv.onpointerdown=e=>{
  const p=hitSurface(e);
  drag=onTattoo(p)?{move:[off[0]-p[0],off[1]-p[1]]}:{x:e.clientX,y:e.clientY,yaw,turned:false};
  cv.setPointerCapture(e.pointerId);
};
cv.onpointermove=e=>{
  if(!drag)return;
  if(drag.move){
    const p=hitSurface(e);if(!p)return;const s=PARTS[part],F=frameOf(part),mx=s.limb?F.rad*2.2:.3,my=s.limb?F.len*.45:.35;
    off=[Math.max(-mx,Math.min(mx,p[0]+drag.move[0])),Math.max(-my,Math.min(my,p[1]+drag.move[1]))];update();return;
  }
  const dx=e.clientX-drag.x;if(Math.hypot(dx,e.clientY-drag.y)>8)drag.turned=true;
  if(drag.turned){yaw=drag.yaw-dx*.012;update(false);}
};
cv.onpointerup=e=>{
  if(drag&&!drag.move&&!drag.turned){
    const h=hitBody(e);
    if(h){let id,d=.45;for(const k in PARTS){const x=frameOf(k).C.distanceTo(h.point);if(x<d){d=x;id=k;}}if(id&&id!==part)select(id,false);}
  }
  drag=null;
};
cv.onpointercancel=()=>drag=null;

["tsize","trot"].forEach(id=>$(id).addEventListener("input",()=>update()));
$("tink").addEventListener("input",()=>update(false));
new ResizeObserver(()=>update(false)).observe(cv);

window.tryon3d={
  show(on){$("stage3d").hidden=!on;$("stage").hidden=on;$("bodybox").hidden=!on;$("curvebox").hidden=on;if(on)update();},
  blob(done){render();cv.toBlob(done);}
};
window.tryon3d.show(true);select(part);setInk();
})();
