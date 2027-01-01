/* 3D-букет для конструктора «Піонії». Моделі квітів, стебел і обгорток будуються кодом (three.js r128).
   Використання: Bouquet3D.mount(елемент) → true/false; Bouquet3D.set({kind,count,wrap}). */
(function(){
  'use strict';
  var T=window.THREE;
  if(!T){window.Bouquet3D=null;return}
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PI=Math.PI, GOLD=2.39996323;

  // ---------- допоміжне
  function rnd(seed){var s=seed%2147483647;if(s<=0)s+=2147483646;return function(){s=s*16807%2147483647;return(s-1)/2147483646}}
  function col(hex){return new T.Color(hex).convertSRGBToLinear()}
  function mixc(a,b,t){return a.clone().lerp(b,Math.max(0,Math.min(1,t)))}
  function Mesher(){this.p=[];this.c=[];this.i=[]}
  // сітка (u,v) → точка у локальних координатах, переноситься матрицею m
  Mesher.prototype.grid=function(nu,nv,fn,cfn,m){
    var base=this.p.length/3,v=new T.Vector3(),i,j;
    for(j=0;j<=nv;j++)for(i=0;i<=nu;i++){
      var q=fn(i/nu,j/nv);v.set(q[0],q[1],q[2]);if(m)v.applyMatrix4(m);
      this.p.push(v.x,v.y,v.z);var c=cfn(i/nu,j/nv);this.c.push(c.r,c.g,c.b);
    }
    for(j=0;j<nv;j++)for(i=0;i<nu;i++){var a=base+j*(nu+1)+i,b=a+1,c2=a+nu+1,d=c2+1;this.i.push(a,c2,b,b,c2,d)}
  };
  Mesher.prototype.geo=function(){
    var g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere();return g;
  };

  // пелюстка: росте вздовж +Y, внутрішній бік дивиться на -Z (до центру квітки)
  function petalFn(o){
    return function(u,v){
      var prof=Math.pow(Math.sin(PI*Math.min(1,0.06+v*0.97)),o.round||0.75)*(0.3+0.7*Math.min(1,v*1.7));
      var w=o.wid*prof, x=(u-0.5)*w, e=(2*u-1)*(2*u-1);
      var z=-o.cup*o.len*0.45*e*Math.min(1,v*1.3) + (o.curl||0)*o.len*v*v + (o.ruffle||0)*o.len*Math.sin(u*PI*(o.waves||5)+(o.ph||0))*v*v;
      var y=v*o.len*(1-0.08*e);
      return [x,y,z];
    };
  }
  function placePetal(theta,tilt,off,lift){
    var m=new T.Matrix4().makeRotationY(theta);
    m.multiply(new T.Matrix4().makeTranslation(0,lift||0,off));
    m.multiply(new T.Matrix4().makeRotationX(tilt));
    return m;
  }

  // ---------- квіти (одна голівка = одна геометрія)
  var FLOWERS={
    rose:{size:0.27,build:function(s,seed){
      var M=new Mesher(),r=rnd(seed),L,k,base=col('#4a0610'),mid=col('#9e1027'),tip=col('#cf2a43');
      var layers=[3,4,5,5,6,7];
      for(L=0;L<layers.length;L++){
        var n=layers[L],len=s*(0.5+L*0.11),o={len:len,wid:len*(1.05+L*0.05),cup:0.95-L*0.11,curl:L>3?0.16*(L-3):0,round:0.55};
        for(k=0;k<n;k++){
          var th=k*2*PI/n+L*0.9+r()*0.3, tilt=(0.1+L*0.23+r()*0.06);
          var dark=1-L/layers.length;
          M.grid(6,6,petalFn(o),function(u,v){return mixc(mixc(base,mid,v*1.4),tip,(v-0.6)*1.5*(1-dark*0.6))},placePetal(th,tilt,s*0.035*L,-s*0.05*L));
        }
      }
      return M.geo();
    }},
    peony:{size:0.34,build:function(s,seed){
      var M=new Mesher(),r=rnd(seed),L,k,base=col('#9c2450'),tip=col('#f08fae');
      for(L=0;L<7;L++){
        var n=Math.round(6+L*1.6),len=s*(0.42+L*0.075);
        for(k=0;k<n;k++){
          var o={len:len*(0.9+r()*0.2),wid:len*1.25,cup:0.75-L*0.05,curl:0.04+L*0.02,ruffle:0.035,waves:4+Math.round(r()*3),ph:r()*6,round:0.35};
          var th=k*2*PI/n+L*0.5+r()*0.4, tilt=0.08+L*0.2+r()*0.1;
          M.grid(7,6,petalFn(o),function(u,v){return mixc(base,tip,0.25+v*0.9)},placePetal(th,tilt,s*0.03*L,-s*0.04*L));
        }
      }
      return M.geo();
    }},
    tulip:{size:0.22,build:function(s,seed){
      var M=new Mesher(),r=rnd(seed),k,base=col('#7d1a3d'),mid=col('#e24d7f'),tip=col('#ffb3cb');
      for(k=0;k<6;k++){
        var inner=k%2,o={len:s*(1.55-inner*0.08),wid:s*(1.15-inner*0.1),cup:1.15,curl:-0.04,round:1.1};
        M.grid(7,8,petalFn(o),function(u,v){var e=Math.abs(2*u-1);return mixc(mixc(base,mid,v*2),tip,(v-0.55)*1.6+e*0.35)},placePetal(k*PI/3+inner*0.2+r()*0.1,0.16+inner*-0.05,s*0.05,0));
      }
      return M.geo();
    }},
    daisy:{size:0.24,build:function(s,seed){
      var M=new Mesher(),r=rnd(seed),k,w=col('#fbfaf5'),wb=col('#d9d8cf'),y1=col('#f0a417'),y2=col('#ffd23d');
      for(k=0;k<26;k++){
        var layer=k%2,o={len:s*(0.95+r()*0.12),wid:s*0.24,cup:0.15,curl:0.12,round:0.9};
        M.grid(3,5,petalFn(o),function(u,v){return mixc(wb,w,v*2)},placePetal(k*2*PI/26+layer*0.12,1.45-layer*0.12,s*0.2,s*0.02));
      }
      // середина
      M.grid(14,8,function(u,v){var a=u*2*PI,b=v*PI/2,rr=s*0.3;var bump=1+0.05*Math.sin(a*9)*Math.sin(b*8);return [Math.cos(a)*Math.sin(b)*rr*bump,Math.cos(b)*rr*0.55*bump+s*0.02,Math.sin(a)*Math.sin(b)*rr*bump]},function(u,v){return mixc(y2,y1,v+0.15*Math.sin(u*60))},null);
      return M.geo();
    }}
  };
  function leafGeo(len,wid){
    var M=new Mesher(),g1=col('#2f5a37'),g2=col('#5f9a62');
    M.grid(4,6,petalFn({len:len,wid:wid,cup:0.25,curl:0.18,round:0.9}),function(u,v){return mixc(g1,g2,Math.abs(2*u-1)*0.8+v*0.3)},null);
    return M.geo();
  }

  // ---------- обгортки
  var WRAPS={
    kraft:{paper:'#a87a4b',edge:'#c99a68',ribbon:'#f4ecd8',fiber:true},
    white:{paper:'#efe9df',edge:'#ffffff',ribbon:'#eea9a3',fiber:false},
    blush:{paper:'#e3a7b6',edge:'#f7d2dc',ribbon:'#fbf7f2',fiber:false}
  };
  function paperTexture(fiber){
    var c=document.createElement('canvas');c.width=c.height=256;var x=c.getContext('2d'),i;
    x.fillStyle='#fff';x.fillRect(0,0,256,256);
    var r=rnd(7);
    for(i=0;i<5000;i++){x.fillStyle='rgba(0,0,0,'+(r()*0.05)+')';x.fillRect(r()*256,r()*256,1,1)}
    if(fiber)for(i=0;i<700;i++){x.strokeStyle='rgba(70,40,10,'+(0.04+r()*0.08)+')';x.lineWidth=0.6;x.beginPath();var a=r()*256,b=r()*256;x.moveTo(a,b);x.lineTo(a+r()*16-8,b+r()*16-8);x.stroke()}
    for(i=0;i<12;i++){var g=x.createLinearGradient(i*21,0,i*21+21,0);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(0.5,'rgba(0,0,0,.07)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(i*21,0,21,256)}
    var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.wrapS=t.wrapT=T.RepeatWrapping;return t;
  }
  function wrapSheet(o){
    // o: rb, R, yb, yt, phi0, phiLen, back (наскільки вища задня частина), seed
    var M=new Mesher(),paper=col(o.color),edge=col(o.edge),r=rnd(o.seed);
    var ph=[r()*6,r()*6];
    M.grid(64,12,function(u,v){
      var th=o.phi0+u*o.phiLen, vv=Math.pow(v,1.0);
      var rad=o.rb+(o.R-o.rb)*Math.pow(vv,1.25);
      rad*=1+0.06*Math.sin(th*11+ph[0])*vv;
      var y=o.yb+(o.yt-o.yb)*vv + o.back*vv*vv*(0.5-0.5*Math.cos(th)) + 0.07*Math.sin(th*4+ph[1])*Math.pow(vv,3);
      return [Math.sin(th)*rad,y,Math.cos(th)*rad];
    },function(u,v){return mixc(paper,edge,Math.pow(v,6)*0.6+0.04*Math.sin(u*90))},null);
    var g=M.geo(),uv=[],i,j;
    for(j=0;j<=12;j++)for(i=0;i<=64;i++)uv.push(i/64*3,j/12);
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    return g;
  }

  // ---------- сцена
  var S={};
  function mount(el,onLost){
    try{
      var cv=document.createElement('canvas');
      var gl=cv.getContext('webgl2',{antialias:true,alpha:true})||cv.getContext('webgl',{antialias:true,alpha:true});
      if(!gl)return false;
      S.el=el;S.onLost=onLost;
      S.r=new T.WebGLRenderer({canvas:cv,context:gl,antialias:true,alpha:true});
      S.r.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
      S.r.outputEncoding=T.sRGBEncoding;S.r.toneMapping=T.ACESFilmicToneMapping;S.r.toneMappingExposure=1.05;
      el.appendChild(cv);cv.setAttribute('aria-hidden','true');
      cv.addEventListener('webglcontextlost',function(e){e.preventDefault();S.ok=false;if(S.onLost)S.onLost()});
      S.scene=new T.Scene();
      S.cam=new T.PerspectiveCamera(30,1,0.1,100);
      S.scene.add(new T.HemisphereLight(0xfff3ef,0x2a1a1c,0.95));
      var key=new T.DirectionalLight(0xfff0e2,1.5);key.position.set(3,5,5);S.scene.add(key);
      var rim=new T.DirectionalLight(0xffb3c6,0.7);rim.position.set(-4,2.5,-4);S.scene.add(rim);
      var fill=new T.DirectionalLight(0xffffff,0.35);fill.position.set(-3,-1,4);S.scene.add(fill);
      S.root=new T.Group();S.scene.add(S.root);
      S.petalMat=new T.MeshStandardMaterial({vertexColors:true,roughness:0.55,metalness:0,side:T.DoubleSide});
      S.stemMat=new T.MeshStandardMaterial({color:col('#3e6b40'),roughness:0.7});
      S.tex={kraft:paperTexture(true),plain:paperTexture(false)};
      S.cache={};S.anim=[];S.rotY=0.5;S.drag=null;S.visible=true;S.dist=8;S.target=new T.Vector3(0,0.6,0);S.curDist=9;
      // крутити пальцем або мишею
      cv.style.touchAction='pan-y';
      cv.addEventListener('pointerdown',function(e){S.drag={x:e.clientX,r:S.rotY};S.touched=true;el.classList.add('touched')});
      window.addEventListener('pointermove',function(e){if(S.drag){S.rotY=S.drag.r+(e.clientX-S.drag.x)*0.012;loop()}});
      window.addEventListener('pointerup',function(){S.drag=null});
      window.addEventListener('pointercancel',function(){S.drag=null});
      if('ResizeObserver' in window)new ResizeObserver(resize).observe(el);else window.addEventListener('resize',resize);
      if('IntersectionObserver' in window)new IntersectionObserver(function(a){S.visible=a[0].isIntersecting;if(S.visible)loop()}).observe(el);
      document.addEventListener('visibilitychange',function(){if(!document.hidden)loop()});
      resize();S.ok=true;return true;
    }catch(err){console.warn('3D недоступне',err);return false}
  }
  function resize(){
    var w=S.el.clientWidth||300,h=S.el.clientHeight||375;
    S.r.setSize(w,h,false);S.r.domElement.style.width='100%';S.r.domElement.style.height='100%';
    S.cam.aspect=w/h;S.cam.updateProjectionMatrix();S.fit&&S.fit();loop();
  }
  function headGeo(kind,variant){
    var key=kind+variant;if(!S.cache[key]){var f=FLOWERS[kind];S.cache[key]=f.build(f.size,variant*9173+kind.length*31+7)}
    return S.cache[key];
  }
  function clearRoot(){
    S.root.traverse(function(o){if(o.geometry&&o.userData.own)o.geometry.dispose();if(o.material&&o.material.userData.own&&o.material.dispose)o.material.dispose()});
    while(S.root.children.length)S.root.remove(S.root.children[0]);
  }
  function set(opt){
    if(!S.ok)return;
    var kind=FLOWERS[opt.kind]?opt.kind:'rose', n=Math.max(1,Math.min(41,opt.count|0)), W=WRAPS[opt.wrap]||WRAPS.kraft;
    var sig=kind+n+opt.wrap;if(S.sig===sig)return;
    var keep=S.lastKind===kind?(S.lastN||0):0, newWrap=S.lastWrap!==opt.wrap;
    S.sig=sig;S.lastKind=kind;S.lastN=n;S.lastWrap=opt.wrap;clearRoot();S.anim=[];
    var s=FLOWERS[kind].size, r=rnd(n*131+kind.length);
    // купол із голівок
    var Rc=s*0.82*Math.sqrt(n)+s*0.15, Rs=Rc*1.25+s, top=1.5, cy=top-Rs;
    var heads=new T.Group();S.root.add(heads);
    var stems=[],i,up=new T.Vector3(0,1,0),tie=new T.Vector3(0,-0.35,0);
    for(i=0;i<n;i++){
      var rr=Rc*Math.sqrt((i+0.5)/n), a=i*GOLD+r()*0.2;
      var x=Math.cos(a)*rr, z=Math.sin(a)*rr, y=cy+Math.sqrt(Math.max(0.01,Rs*Rs-rr*rr));
      var nrm=new T.Vector3(x,y-cy,z).normalize();
      var m=new T.Mesh(headGeo(kind,i%3),S.petalMat);
      m.position.set(x,y,z);
      var q=new T.Quaternion().setFromUnitVectors(up,nrm);
      q.multiply(new T.Quaternion().setFromAxisAngle(up,r()*PI*2));
      m.quaternion.copy(q);
      var sc=(1.18+r()*0.16)*(n<6?1.15:1);m.userData.sc=sc;
      heads.add(m);
      if(reduce||i<keep)m.scale.setScalar(sc);else{m.scale.setScalar(0.001);S.anim.push({o:m,t0:performance.now()+(i-keep)*28,to:sc})}
      var base=new T.Vector3(x,y,z).addScaledVector(nrm,-s*0.3);
      stems.push(base);
    }
    // зелень між квітами й по краю
    if(!S.cache['leaf'+kind])S.cache['leaf'+kind]=leafGeo(s*1.7,s*0.9);
    var lg=S.cache['leaf'+kind],nl=Math.round(7+n*0.45);
    for(i=0;i<nl;i++){
      var la=i/nl*PI*2+r()*0.3, lr=Rc*(0.75+r()*0.3), ly=cy+Math.sqrt(Math.max(0.01,Rs*Rs-lr*lr))-s*0.45;
      var leaf=new T.Mesh(lg,S.petalMat);leaf.userData.own=false;
      leaf.position.set(Math.cos(la)*lr,ly,Math.sin(la)*lr);
      var out=new T.Vector3(Math.cos(la),0.55,Math.sin(la)).normalize();leaf.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),out);leaf.rotateY(PI/2+(r()-0.5)*0.6);
      S.root.add(leaf);
    }
    // стебла: від голівки до перев'язки й униз
    var jit=rnd(n*7);
    stems.forEach(function(b,k){
      var t=new T.Vector3(tie.x+(jit()-0.5)*0.12,tie.y,tie.z+(jit()-0.5)*0.12);
      var end=new T.Vector3(t.x*1.8+(jit()-0.5)*0.15,-1.6-jit()*0.1,t.z*1.8+(jit()-0.5)*0.15);
      var mid=new T.Vector3(b.x*0.45,(b.y+t.y)*0.5,b.z*0.45);
      var curve=new T.CatmullRomCurve3([b,mid,t,end]);
      var sm=new T.Mesh(new T.TubeGeometry(curve,14,0.022+jit()*0.008,5,false),S.stemMat);sm.userData.own=true;
      S.root.add(sm);
    });
    // обгортка: дві частини паперу, спідниця під перев'язкою, стрічка з бантом
    var rimY=cy+Math.sqrt(Math.max(0.01,Rs*Rs-Rc*Rc))-s*0.35, R=Rc+s*0.75;
    var tex=W.fiber?S.tex.kraft:S.tex.plain;
    var pmat=new T.MeshStandardMaterial({vertexColors:true,map:tex,roughness:W.fiber?0.92:0.75,side:T.DoubleSide});pmat.userData.own=true;
    var wrapG=new T.Group();
    [{rb:0.2,R:R*0.93,yb:tie.y,yt:rimY-0.05,phi0:0,phiLen:PI*2,back:0.35,seed:3},
     {rb:0.23,R:R,yb:tie.y,yt:rimY-0.2,phi0:0.9,phiLen:PI*1.45,back:0.55,seed:9}].forEach(function(o){
      o.color=W.paper;o.edge=W.edge;var w=new T.Mesh(wrapSheet(o),pmat);w.userData.own=true;wrapG.add(w);
    });
    var skirt=new T.Mesh(wrapSheet({rb:0.2,R:0.34,yb:tie.y,yt:tie.y-0.38,phi0:0,phiLen:PI*2,back:0,seed:5,color:W.paper,edge:W.paper}),pmat);skirt.userData.own=true;wrapG.add(skirt);
    var rmat=new T.MeshStandardMaterial({color:col(W.ribbon),roughness:0.35,metalness:0.05});rmat.userData.own=true;
    var band=new T.Mesh(new T.TorusGeometry(0.225,0.03,8,40),rmat);band.rotation.x=PI/2;band.position.y=tie.y;band.userData.own=true;wrapG.add(band);
    [-1,1].forEach(function(sd){var loopM=new T.Mesh(new T.TorusGeometry(0.11,0.028,8,24),rmat);loopM.scale.set(1,0.55,1);loopM.position.set(sd*0.1,tie.y,0.25);loopM.rotation.set(0,sd*0.5,sd*0.5);loopM.userData.own=true;wrapG.add(loopM);
      var tail=new T.Mesh(new T.BoxGeometry(0.05,0.32,0.012),rmat);tail.position.set(sd*0.06,tie.y-0.17,0.25);tail.rotation.z=sd*0.25;tail.userData.own=true;wrapG.add(tail)});
    S.root.add(wrapG);
    if(!reduce&&newWrap){wrapG.scale.setScalar(0.94);S.anim.push({o:wrapG,t0:performance.now(),to:1,dur:500})}
    // камера під розмір букета
    var h=top+s*0.6+1.7, wdt=R*2.2+0.3, f=Math.tan(S.cam.fov*PI/360);
    S.fit=function(){S.dist=Math.max(h/(2*f),wdt/(2*f*S.cam.aspect))*1.12};S.fit();
    S.target.set(0,(top+s*0.9-1.65)/2+0.12,0);
    loop();
  }
  var running=false,last=0;
  function loop(){if(running||!S.ok)return;running=true;last=performance.now();requestAnimationFrame(frame)}
  function frame(now){
    var dt=Math.min(0.05,(now-last)/1000);last=now;
    if(!S.drag&&!reduce)S.rotY+=dt*0.35;
    S.root.rotation.y=S.rotY;
    S.curDist+=(S.dist-S.curDist)*(reduce?1:Math.min(1,dt*5));
    S.cam.position.set(0,S.target.y+S.curDist*0.55,S.curDist*0.85);S.cam.lookAt(S.target);
    var busy=false;
    S.anim=S.anim.filter(function(a){var d=a.dur||520,t=(now-a.t0)/d;if(t<0){busy=true;return true}if(t>=1){a.o.scale.setScalar(a.to);return false}
      var e=1+2.2*Math.pow(t-1,3)+1.2*Math.pow(t-1,2);a.o.scale.setScalar(Math.max(0.001,a.to*e));busy=true;return true});
    S.r.render(S.scene,S.cam);
    var need=S.visible&&!document.hidden&&(!reduce||busy||S.drag||Math.abs(S.dist-S.curDist)>0.01);
    if(need)requestAnimationFrame(frame);else running=false;
  }
  window.Bouquet3D={mount:mount,set:set,ready:function(){return !!S.ok}};
})();
