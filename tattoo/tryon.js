/* Примірка на 3D-манекені. Без WebGL лишається плоский малюнок руки.
   Моделі body-m.bin та body-f.bin: Human Base Meshes, Blender Foundation (CC0). */
(()=>{
if(!window.THREE)return;
const cv=$("stage3d");
let R;try{R=new THREE.WebGLRenderer({canvas:cv,antialias:true});}catch(e){return;}
R.setPixelRatio(Math.min(devicePixelRatio,2));R.outputEncoding=THREE.sRGBEncoding;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), lin=c=>new THREE.Color(c).convertSRGBToLinear(), Y=V(0,1,0);
const scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(30,.8,.05,60), ray=new THREE.Raycaster();
scene.background=new THREE.Color(0x171413);
scene.add(new THREE.HemisphereLight(0xfff1e6,0x2a1416,.66));
const key=new THREE.DirectionalLight(0xfff0e2,.7), rim=new THREE.DirectionalLight(0xd7263d,.35);
scene.add(key,key.target,rim);

// постаті: суглоби, очі та межі білизни в метрах
const SEX={
  m:{eyes:[[.0329,1.5794,.1218],[-.0329,1.5794,.1218]],skin:0xc68b6c,
    joint:{shoulder:[.195,1.36,-.008],elbow:[.282,1.11,-.007],hand:[.375,.875,.074],upperleg:[.1,.92,.008],knee:[.124,.5,0],ankle:[.174,.09,-.041]},
    pit:[.175,1.24,.19,1.42],shorts:[.72,.99],bra:[9,9],
    chest:[1.28,.3,.085,.16],stomach:[1.09,.2],back:{all:[1.2,.4],blade:[.09,1.27,.17],top:[1.36,.22],low:[1.05,.18]}},
  f:{eyes:[[.0329,1.5325,.1216],[-.0329,1.5325,.1216]],skin:0xd29a7c,
    joint:{shoulder:[.165,1.31,-.007],elbow:[.232,1.07,-.03],hand:[.344,.855,.035],upperleg:[.095,.9,.004],knee:[.102,.48,0],ankle:[.123,.09,-.024]},
    pit:[.135,1.19,.16,1.37],shorts:[.74,.95],bra:[1.125,1.232],
    chest:[1.302,.16,.065,.11],stomach:[1.05,.18],back:{all:[1.15,.34],blade:[.075,1.22,.14],top:[1.3,.19],low:[1.01,.16]}},
};
const uni={uShorts:{value:new THREE.Vector2()},uBra:{value:new THREE.Vector2()},uEye:{value:1.5}};
// що прикрито білизною: однаково для шкіри та для тату
const CLOTH="uniform vec2 uShorts,uBra;varying vec3 vObj;\nfloat cloth(vec3 p){if(p.y>uShorts.x&&p.y<uShorts.y&&abs(p.x)<.23)return 1.;if(p.y>uBra.x&&p.y<uBra.y&&abs(p.x)<.15&&p.z>-.005)return 1.;return 0.;}\n";
const withPos=sh=>{Object.assign(sh.uniforms,uni);sh.vertexShader="varying vec3 vObj;\n"+sh.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvObj=position;");};
const skin=new THREE.MeshStandardMaterial({roughness:.62});
skin.onBeforeCompile=sh=>{
  withPos(sh);
  sh.fragmentShader=CLOTH+`uniform float uEye;
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float nz(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 lin3(float r,float g,float b){return pow(vec3(r,g,b),vec3(2.2));}
`+sh.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
vec3 p=vObj;diffuseColor.rgb*=.93+.08*nz(p*95.)+.06*nz(p*23.);
float lip=1.-smoothstep(.75,1.15,length(vec2(p.x/.024,(p.y-(uEye-.071))/.0085)));
if(p.z>.1)diffuseColor.rgb=mix(diffuseColor.rgb,lin3(.66,.36,.34),lip*.85);
float brow=1.-smoothstep(.6,1.25,length(vec2((abs(p.x)-.034)/.024,(p.y-uEye-.022+2.5*(abs(p.x)-.036)*(abs(p.x)-.036)*4.)/.0045)));
if(p.z>.1)diffuseColor.rgb=mix(diffuseColor.rgb,lin3(.2,.13,.09),brow*.85);
float top=uEye+.066-smoothstep(.0,.11,.12-p.z)*.11;
float hair=smoothstep(top-.006,top+.006,p.y)*step(abs(p.x),.12);
diffuseColor.rgb=mix(diffuseColor.rgb,lin3(.17,.11,.08)*(.75+.6*nz(p*vec3(600.,200.,600.))),hair);
if(cloth(p)>.5)diffuseColor.rgb=lin3(.1,.09,.09)*(.85+.3*nz(p*300.));`);
};
let geo=new THREE.BufferGeometry(),base=new Float32Array(0),sex="m",nbr=[];
const body=new THREE.Mesh(geo,skin);body.visible=false;scene.add(body);
const extras=new THREE.Group();scene.add(extras);
function dress(){
  const S=SEX[sex];skin.color.copy(lin(S.skin));
  uni.uShorts.value.set(...S.shorts);uni.uBra.value.set(...S.bra);uni.uEye.value=S.eyes[0][1];
  while(extras.children.length)extras.remove(extras.children[0]);
  const ball=(r,c,x,y,z,rough)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(r,24,18),new THREE.MeshStandardMaterial({color:lin(c),roughness:rough}));m.position.set(x,y,z);extras.add(m);return m;};
  for(const[x,y,z]of S.eyes){ball(.0122,0xe9e2dc,x,y,z-.001,.2);ball(.0054,0x4a3426,x,y,z+.0083,.15);ball(.0026,0x0c0807,x,y,z+.0122,.1);}
  if(sex==="f")ball(.052,0x2b1b13,0,S.eyes[0][1]+.035,-.075,.85); // вузол волосся
}

// місця на тілі
const joint=(n,side)=>{const p=SEX[sex].joint[n];return V(p[0]*side,p[1],p[2]);};
let PARTS={};
function makeParts(){
  const S=SEX[sex];PARTS={};
  for(const[k,side,tag]of[["R",-1," пр."],["L",1," лів."]]){
    PARTS["forearm"+k]={name:"Передпліччя"+tag,kind:"arm",limb:["elbow","hand"],side,t:.45,f:[side*.9,0,1],size:.125,rad:.075,view:.52};
    PARTS["shoulder"+k]={name:"Плече"+tag,kind:"arm",limb:["shoulder","elbow"],side,t:.55,f:[side,0,.45],size:.135,rad:.09,view:.56};
    PARTS["thigh"+k]={name:"Стегно"+tag,kind:"leg",limb:["upperleg","knee"],side,t:.68,f:[side*.25,0,1],size:.17,rad:.125,view:.72};
    PARTS["calf"+k]={name:"Литка"+tag,kind:"leg",limb:["knee","ankle"],side,t:.34,f:[side*.1,0,-1],size:.145,rad:.1,view:.66};
  }
  const torso=(id,group,label,name,x,y,z,size,view)=>PARTS[id]={name,group,label,c:[x,y],f:[0,0,z],size,view};
  const[cy,ca,cx,cs]=S.chest;
  torso("chest","chest","Груди повністю","Груди",0,cy,1,ca,.66);
  torso("chestL","chest","Ліва частина","Груди зліва",cx,cy,1,cs,.6);
  torso("chestR","chest","Права частина","Груди справа",-cx,cy,1,cs,.6);
  torso("stomach",null,null,"Живіт",0,S.stomach[0],1,S.stomach[1],.64);
  const b=S.back;
  torso("back","back","Вся спина","Вся спина",0,b.all[0],-1,b.all[1],.86);
  torso("bladeL","back","Ліва лопатка","Ліва лопатка",b.blade[0],b.blade[1],-1,b.blade[2],.7);
  torso("bladeR","back","Права лопатка","Права лопатка",-b.blade[0],b.blade[1],-1,b.blade[2],.7);
  torso("backTop","back","Верх спини","Верх спини",0,b.top[0],-1,b.top[1],.7);
  torso("loin","back","Поясниця","Поясниця",0,b.low[0],-1,b.low[1],.7);
}

// товщина: розсуваємо вершини від осі руки чи ноги, з плавним переходом до тулуба
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const thick={arm:1,leg:1};
const LIMBS={arm:{chain:["shoulder","elbow","hand"],r0:.085,r1:.115},leg:{chain:["upperleg","knee","ankle"],r0:.12,r1:.16,ramp:.35}};
let weights={},isArm=new Uint8Array(0);
function nearest(p,segs){
  let best=null;
  segs.forEach((s,k)=>{
    const raw=p.clone().sub(s.a).dot(s.d)/(s.len*s.len), t=Math.min(1,Math.max(0,raw)), c=s.a.clone().addScaledVector(s.d,t), dist=p.distanceTo(c);
    if(!best||dist<best.dist)best={k,raw,c,dist};
  });
  return best;
}
const vert=i=>V(base[i*3],base[i*3+1],base[i*3+2]);
function makeWeights(){
  const n=base.length/3,[x0,y0,x1,y1]=SEX[sex].pit;weights={arm:[],leg:[]};isArm=new Uint8Array(n);
  for(const kind in LIMBS){
    const L=LIMBS[kind];
    for(const side of[-1,1]){
      const J=L.chain.map(j=>joint(j,side)), segs=[[J[0],J[1]],[J[1],J[2]]].map(([a,b])=>({a,d:b.clone().sub(a),len:b.distanceTo(a)}));
      // на скільки вершина зовні від лінії пахви
      const out=p=>p.x*side-(x0+(x1-x0)*(p.y-y0)/(y1-y0));
      if(kind==="leg"){
        for(let i=0;i<n;i++){
          const p=vert(i);if(p.x*side<=0||p.y>SEX[sex].shorts[1])continue;
          const b=nearest(p,segs);let w=1-smooth(L.r0,L.r1,b.dist);
          w*=b.k===0?smooth(0,L.ramp,b.raw):1-smooth(.82,1.08,b.raw);
          if(w>.001)weights.leg.push([i,b.c,w,side]);
        }
        continue;
      }
      // рука: лише те, що з'єднане з передпліччям по поверхні, тому боки тулуба не чіпаємо
      const seen=new Uint8Array(n),queue=[];
      for(let i=0;i<n;i++){const p=vert(i);if(p.x*side>0&&nearest(p,[segs[1]]).dist<.05){seen[i]=1;queue.push(i);}}
      while(queue.length){
        const i=queue.pop(),p=vert(i),b=nearest(p,segs);isArm[i]=1;
        let w=1-smooth(L.r1,L.r1+.03,b.dist);
        if(b.k===0&&b.raw<.5)w*=smooth(0,.11,out(p));
        if(b.k===1)w*=1-smooth(.82,1.08,b.raw);        // кисть лишається як була
        if(w>.001)weights.arm.push([i,b.c,w,side]);
        for(const j of nbr[i]){
          if(seen[j])continue;const q=vert(j);
          if(q.x*side>0&&out(q)>0&&(q.y<y1||nearest(q,segs).dist<.08)){seen[j]=1;queue.push(j);}
        }
      }
    }
  }
}
function reshape(){
  if(!base.length)return;
  const pos=geo.attributes.position.array;pos.set(base);
  for(const kind in weights){
    const k=thick[kind]-1;if(!k)continue;
    for(const[i,c,w,side]of weights[kind]){
      const x=base[i*3],y=base[i*3+1],z=base[i*3+2],m=k*w;
      let nx=x+(x-c.x)*m; if(nx*side<.002)nx=side*Math.min(.002,x*side); // ноги не заходять одна в одну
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
    ray.set(A.clone().addScaledVector(d,s0).addScaledVector(f,.3),f.clone().negate());
    const h=ray.intersectObject(body)[0];rad=h?Math.max(.02,.3-h.distance):.045;
    C=A.clone().addScaledVector(d,s0).addScaledVector(f,rad);
  }else{
    up.addScaledVector(f,-up.dot(f)).normalize();ray.set(V(s.c[0]+.004,s.c[1],f.z),V(0,0,-f.z));
    const h=ray.intersectObject(body)[0];C=h?h.point:V(s.c[0],s.c[1],.1*f.z);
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
  q.sub(F.C);if(Math.abs(q.dot(F.f))>.16)return null;
  return[q.dot(F.right),-q.dot(F.up)];
}

// шар тату поверх шкіри
const inkCanvas=document.createElement("canvas");inkCanvas.width=inkCanvas.height=1024;
const tex=new THREE.CanvasTexture(inkCanvas);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=R.capabilities.getMaxAnisotropy();
const inkMat=new THREE.MeshStandardMaterial({map:tex,transparent:true,depthWrite:false,roughness:.55,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
inkMat.onBeforeCompile=sh=>{withPos(sh);sh.fragmentShader=CLOTH+sh.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\nif(cloth(vObj)>.5)discard;");};
const decal=new THREE.Mesh(new THREE.BufferGeometry(),inkMat);decal.renderOrder=2;scene.add(decal);

let part="forearmR", off=[0,0], yaw=0, queued=false;
const tattooSize=()=>PARTS[part].size*$("tsize").value/300;
function patch(){
  if(!base.length)return;
  const s=PARTS[part],F=frameOf(part),P=geo.attributes.position,N=geo.attributes.normal,IDX=geo.index.array;
  const size=tattooSize(),a=$("trot").value*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a),seen=new Map(),q=V(),n=V();
  const map=i=>{
    if(seen.has(i))return seen.get(i);
    q.fromBufferAttribute(P,i);let r=surface(s,F,q);
    if(r&&!s.limb&&(isArm[i]||n.fromBufferAttribute(N,i).dot(F.f)<=.05))r=null;
    if(r){const x=r[0]-off[0],y=r[1]-off[1];r=[.5+(x*cos+y*sin)/size,.5+(y*cos-x*sin)/size];}
    seen.set(i,r);return r;
  };
  const pos=[],nor=[],uv=[];
  for(let t=0;t<IDX.length;t+=3){
    const tri=[IDX[t],IDX[t+1],IDX[t+2]],m=tri.map(map);if(m.some(x=>!x))continue;
    if([0,1].some(k=>m.every(x=>x[k]<0)||m.every(x=>x[k]>1)))continue;
    tri.forEach((i,k)=>{q.fromBufferAttribute(P,i);n.fromBufferAttribute(N,i);pos.push(q.x+n.x*.0012,q.y+n.y*.0012,q.z+n.z*.0012);nor.push(n.x,n.y,n.z);uv.push(m[k][0],1-m[k][1]);});
  }
  decal.geometry.dispose();const g=decal.geometry=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
}
function render(){
  const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h||!base.length)return;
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

// кнопки місця, підпункти, товщина
const MAIN=[["forearmR","Передпліччя пр."],["forearmL","Передпліччя лів."],["chest","Груди"],["shoulderR","Плече пр."],["shoulderL","Плече лів."],["stomach","Живіт"],["thighR","Стегно пр."],["thighL","Стегно лів."],["back","Спина"],["calfR","Литка пр."],["calfL","Литка лів."]];
const mark=(box,test)=>document.querySelectorAll(box+" button").forEach(b=>{const on=test(b.dataset.id);b.classList.toggle("on",on);b.setAttribute("aria-pressed",on);});
const button=(box,id,text,click)=>{const b=document.createElement("button");b.type="button";b.dataset.id=id;b.textContent=text;b.onclick=click;$(box).append(b);};
function select(id,turn=true){
  if(turn||!base.length)yaw=0;
  else{const d=cam.position.clone().sub(frameOf(id).C),f=frameOf(id).f,a=Math.atan2(d.x,d.z)-Math.atan2(f.x,f.z);yaw=Math.atan2(Math.sin(a),Math.cos(a));}
  part=id;off=[0,0];const s=PARTS[id];window.tattooPlace=s.name.replace(" пр."," (праворуч)").replace(" лів."," (ліворуч)")+(sex==="f"?" (жіноча постать)":"");
  mark("#parts",k=>k===(s.group||id));
  $("subparts").replaceChildren();$("subparts").hidden=!s.group;
  if(s.group)for(const k in PARTS)if(PARTS[k].group===s.group)button("subparts",k,PARTS[k].label,()=>select(k));
  mark("#subparts",k=>k===id);
  const kind=s.kind;$("thickbox").hidden=!kind;
  if(kind){$("thickname").textContent=kind==="arm"?"Товщина рук":"Товщина ніг";$("thick").value=Math.round(thick[kind]*100);$("thickval").textContent=$("thick").value+"%";}
  update();
}
for(const[id,text]of MAIN)button("parts",id,text,()=>select(id));
$("thick").oninput=()=>{const kind=PARTS[part].kind;thick[kind]=$("thick").value/100;$("thickval").textContent=$("thick").value+"%";reshape();update();};

// завантаження постаті
const cache={};
const load=s=>cache[s]||(cache[s]=fetch("body-"+s+".bin").then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer();}).catch(e=>{delete cache[s];throw e;}));
let wanted="m";
async function setSex(s){
  wanted=s;mark("#sexes",k=>k===s);$("loading").hidden=false;$("loading").textContent="Завантажую модель…";
  let buf;try{buf=await load(s);}catch(e){$("loading").textContent="Не вдалося завантажити модель. Оновіть сторінку.";return;}
  if(wanted!==s)return;
  const[nv,nt]=new Uint32Array(buf,0,2);
  sex=s;base=Float32Array.from(new Int16Array(buf,8,nv*3),v=>v/10000);
  const idx=new Uint16Array(buf,8+nv*6,nt*3);
  nbr=Array.from({length:nv},()=>new Set());
  for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){const a=idx[i+k],b=idx[i+(k+1)%3];nbr[a].add(b);nbr[b].add(a);}
  geo.dispose();geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.BufferAttribute(base.slice(),3));geo.setIndex(new THREE.BufferAttribute(idx,1));geo.computeVertexNormals();
  body.geometry=geo;body.visible=true;
  dress();makeParts();makeWeights();reshape();$("loading").hidden=true;select(part);
}
for(const[s,text]of[["m","Чоловік"],["f","Жінка"]])button("sexes",s,text,()=>setSex(s));

// палець: по тату пересуває його, поза ним крутить манекен, дотик по іншому місцю обирає його
const hitBody=e=>{if(!base.length)return null;const r=cv.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},cam);return ray.intersectObject(body)[0];};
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
    if(h){let id,d=.17;for(const k in PARTS){const x=frameOf(k).C.distanceTo(h.point);if(x<d){d=x;id=k;}}if(id&&id!==part)select(id,false);}
  }
  drag=null;
};
cv.onpointercancel=()=>drag=null;
cv.addEventListener("keydown",e=>{
  const step={ArrowLeft:.2,ArrowRight:-.2}[e.key];if(!step)return;
  e.preventDefault();yaw+=step;update(false);
});

["tsize","trot"].forEach(id=>$(id).addEventListener("input",()=>update()));
$("tink").addEventListener("input",()=>update(false));
new ResizeObserver(()=>update(false)).observe(cv);

window.tryon3d={
  show(on){$("stage3d").hidden=!on;$("stage").hidden=on;$("bodybox").hidden=!on;$("curvebox").hidden=on;if(on)update();},
  fit(){const s=PARTS[part];return{cm:Math.min(30,Math.max(3,Math.round(tattooSize()*100))),rate:s.kind&&!part.startsWith("thigh")?"1":"1.2"};},
  blob(done){render();cv.toBlob(done);}
};
makeParts();window.tryon3d.show(true);setInk();setSex("m");
})();
