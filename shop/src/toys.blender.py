import bpy, math, sys
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]+[1]
M={}
def mat(n,h,r=.35,m=0,em=0,coat=.6):
    if n in M: return M[n]
    a=bpy.data.materials.new(n);a.use_nodes=True;b=a.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(h);b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=m
    if coat:b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.15
    if em:b.inputs['Emission Color'].default_value=lin(h);b.inputs['Emission Strength'].default_value=em
    M[n]=a;return a
def empty(n):
    e=bpy.data.objects.new(n,None);S.collection.objects.link(e);return e
def fin(p,m,smooth=True,bev=0,sub=0,seg=4,loc=None,rot=None):
    o=bpy.context.object;o.data.materials.append(m);o.parent=p
    if bev:
        x=o.modifiers.new('b','BEVEL');x.width=bev;x.segments=seg;x.limit_method='ANGLE'
    if sub:
        x=o.modifiers.new('s','SUBSURF');x.levels=x.render_levels=sub
    if smooth:
        for f in o.data.polygons:f.use_smooth=True
    return o
R=math.radians
def box(p,m,loc,dim,bev=.06,rot=(0,0,0),seg=4):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=[R(a) for a in rot]);o=bpy.context.object;o.scale=dim
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return fin(p,m,bev=bev,seg=seg)
def ball(p,m,loc,dim,rot=(0,0,0),s=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=s,ring_count=s//2+2,radius=1,location=loc,rotation=[R(a) for a in rot]);bpy.context.object.scale=dim
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return fin(p,m)
def cyl(p,m,loc,r,h,rot=(0,0,0),bev=.03,v=32,r2=None):
    if r2 is None:bpy.ops.mesh.primitive_cylinder_add(vertices=v,radius=r,depth=h,location=loc,rotation=[R(a) for a in rot])
    else:bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r2,depth=h,location=loc,rotation=[R(a) for a in rot])
    return fin(p,m,bev=bev,seg=3)
def tor(p,m,loc,r,t,rot=(0,0,0),a=36,b=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=a,minor_segments=b,location=loc,rotation=[R(x) for x in rot])
    return fin(p,m)
W=mat('white','eef2f8',.3);K=mat('graphite','23272f',.42);K2=mat('rubber','121419',.75,coat=0);ST=mat('steel','c9d2de',.22,1,coat=0);BR=mat('brass','d9a441',.25,1,coat=0)
OR=mat('orange','f0761c');BL=mat('blue','2f6fe8');RD=mat('red','d5302f');TL=mat('teal','139a9c');WD=mat('walnut','7a4a2b',.5,coat=.3);WL=mat('walnutlight','a56a3f',.5,coat=.3)
GLOW=mat('glow','ffb84a',.4,em=2.2);SCR=mat('screen','4fd8ff',.3,em=1.2);FUR=mat('fur','8b93a3',.75,coat=0);FURL=mat('furlight','dfe3ea',.75,coat=0);EYE=mat('eye','f2a81d',.15)
CR=mat('carton','c99055',.7,coat=0);CI=mat('cartonin','a8703a',.8,coat=0);PK=mat('tapeblue','2f7bff')
# Z up, facing -Y. ~ 2 units tall each
def prism(p,m,pts,y0,y1,bev=.04):
    me=bpy.data.meshes.new('pr');n=len(pts);me.from_pydata([(x,y0,z) for x,z in pts]+[(x,y1,z) for x,z in pts],[],[list(range(n)),list(range(2*n-1,n-1,-1))]+[[i,i+n,(i+1)%n+n,(i+1)%n] for i in range(n)])
    me.update();o=bpy.data.objects.new('pr',me);S.collection.objects.link(o);bpy.context.view_layer.objects.active=o
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
    return fin(p,m,bev=bev)
# акумуляторний шуруповерт
p=empty('instrumenty')
cyl(p,BL,(.2,0,.5),.36,1.05,(0,90,0),.09);cyl(p,K,(.78,0,.5),.3,.24,(0,90,0),.05);cyl(p,K,(-.42,0,.5),.33,.22,(0,90,0),.05);cyl(p,OR,(-.56,0,.5),.31,.12,(0,90,0),.03)
cyl(p,K,(-.76,0,.5),.27,.36,(0,-90,0),.04,32,.15);cyl(p,ST,(-1.12,0,.5),.055,.5,(0,90,0),.01,6);cyl(p,ST,(-1.38,0,.5),.055,.1,(0,-90,0),0,6,.01)
prism(p,K,[(.02,.3),(.6,.3),(.78,-.62),(.3,-.62)],-.19,.19,.09);prism(p,BL,[(.5,.3),(.72,.3),(.88,-.6),(.68,-.6)],-.13,.13,.05)
box(p,OR,(.04,0,.06),(.12,.16,.26),.04,(0,14,0));box(p,K,(.46,0,-.84),(1.02,.62,.44),.08);box(p,BL,(.46,0,-.66),(.9,.56,.14),.04);box(p,OR,(.46,-.32,-.88),(.42,.03,.12),.01)
for i in range(4):box(p,K2,(.1+i*.16,-.335,.5),(.07,.06,.3),.02)
# колесо
p=empty('avto')
o=tor(p,K2,(0,0,0),.86,.27,(90,0,0),64,20);o.scale=(1,1,1.25)
cyl(p,ST,(0,.02,0),.7,.42,(90,0,0),.03,48);cyl(p,K,(0,-.1,0),.62,.3,(90,0,0),.02,48)
tor(p,ST,(0,-.24,0),.66,.05,(90,0,0),56,10)
for i in range(5):
    a=i*72
    for d in(-9,9):
        t=R(a+d);box(p,ST,(math.sin(t)*.36,-.29,math.cos(t)*.36),(.1,.09,.62),.03,(0,a+d*.2,0))
cyl(p,ST,(0,-.3,0),.17,.14,(90,0,0),.04,32);cyl(p,RD,(0,-.38,0),.09,.04,(90,0,0),.01,24)
for i in range(5):t=R(i*72+36);cyl(p,K,(math.sin(t)*.115,-.375,math.cos(t)*.115),.018,.03,(90,0,0),0,6)
for i in range(40):t=R(i*9);box(p,K2,(math.sin(t)*1.115,0,math.cos(t)*1.115),(.09,.5,.05),.015,(0,i*9,0),1)
# намет
p=empty('turyzm')
L=1.25
for s in(-1,1):prism(p,OR,[(0,.86),(0,.78),(s*1.12,-.72),(s*1.2,-.72)],-L*.62,L*.85,.015)
prism(p,OR,[(0,.8),(-1.1,-.72),(1.1,-.72)],L*.8,L*.83,.0);prism(p,GLOW,[(0,.55),(-.75,-.68),(.75,-.68)],.3,.33,0)
for s in(-1,1):prism(p,WL if 0 else OR,[(s*.03,.74),(s*1.1,-.72),(s*.52,-.72),(s*.4,-.2)],-L*.58,-L*.55,.012)
box(p,K,(0,.1,-.76),(2.35,2.0,.07),.03);box(p,TL,(.05,-.2,-.66),(.62,1.0,.13),.06);cyl(p,BL,(.05,.2,-.55),.12,.5,(0,90,0),.05,20)
for s in(-1,1):cyl(p,ST,(s*1.28,-.74,-.72),.03,.22,(0,s*20,0),0,8)
cyl(p,ST,(0,.14,.86),.035,1.9,(90,0,0),.01,12)
# колонка
p=empty('elektronika')
box(p,K,(0,0,0),(1.5,1.0,2.15),.16,seg=6);box(p,K2,(0,-.47,0),(1.32,.1,1.96),.08)
for z,r in((-.36,.5),(.55,.28)):
    tor(p,BR,(0,-.53,z),r,.045,(90,0,0),48,10);cyl(p,K,(0,-.5,z),r*.97,.08,(90,0,0),.0,40);tor(p,K2,(0,-.55,z),r*.78,.06,(90,0,0),40,10);ball(p,BR,(0,-.5,z),(r*.38,.13,r*.38))
box(p,SCR,(0,-.53,.93),(.5,.03,.06),.01)
for s in(-1,1):box(p,BR,(s*.58,0,1.16),(.08,.18,.22),.03)
cyl(p,WD,(0,0,1.28),.075,1.25,(0,90,0),.03,20)
# лампа Едісона
p=empty('svitlo')
GLS=mat('bulb','ffd48a',.08,em=.55)
ball(p,GLS,(0,0,.3),(.74,.74,.76),s=40);cyl(p,GLS,(0,0,-.42),.36,.56,bev=0,v=40,r2=.6)
cyl(p,BR,(0,0,-.78),.37,.3,bev=.04);
for i in range(4):tor(p,BR,(0,0,-.72-i*.1),.36-.01*i,.045,(3,0,0),32,8)
cyl(p,K,(0,0,-1.12),.3,.16,(180,0,0),.02,32,.14)
cu=bpy.data.curves.new('fil','CURVE');cu.dimensions='3D';cu.bevel_depth=.035;cu.bevel_resolution=3;sp=cu.splines.new('POLY');P=[(-.34+.085*i,-.70,(.52 if i%2 else -.02)) for i in range(9)];sp.points.add(len(P)-1)
for a_,b_ in zip(sp.points,P):a_.co=(b_[0],-math.sqrt(max(0,.76**2-b_[0]**2-(b_[2]-.3)**2))-.0,b_[2],1)
o=bpy.data.objects.new('fil',cu);S.collection.objects.link(o);o.data.materials.append(mat('filament','fff6dd',.3,em=6));o.parent=p
# гейзерна кавоварка
p=empty('kukhnya')
def oct_(m,z,r1,r2,h):
    bpy.ops.mesh.primitive_cone_add(vertices=8,radius1=r1,radius2=r2,depth=h,location=(0,0,z),rotation=(0,0,R(22.5)));return fin(p,m,bev=.03,smooth=False)
oct_(ST,-.68,.72,.52,.82);cyl(p,ST,(0,0,-.2),.55,.16,bev=.04,v=40);oct_(ST,.32,.5,.7,.88);oct_(ST,.83,.72,.62,.12);oct_(ST,.96,.6,.2,.18);cyl(p,K,(0,0,1.14),.1,.22,bev=.05,v=20)
prism(p,ST,[(-.56,.74),(-.98,.72),(-.55,.2)],-.13,.13,.02)
prism(p,K,[(.6,.78),(1.2,.72),(1.22,.5),(1.08,-.32),(.92,-.32),(.98,.48),(.62,.55)],-.1,.1,.05)
# комод
p=empty('poryadok')
box(p,WD,(0,0,.02),(1.75,.95,1.75),.05)
for i in range(3):
    z=.58-i*.55;d=.3 if i==1 else .06
    box(p,WL,(0,-.47-d/2+.03,z),(1.56,d+.02,.48),.03)
    if i==1:box(p,K2,(0,-.63,z+.236),(1.4,.24,.012),0)
    for s in(-1,1):cyl(p,BR,(s*.42,-.49-d,z),.055,.1,(90,0,0),.02,20)
for sx in(-1,1):
    for sy in(-1,1):cyl(p,BR,(sx*.7,sy*.33,-1.02),.05,.36,(180,0,0),.01,16,.035)
cyl(p,TL,(-.45,0,1.05),.17,.32,bev=.06,v=28,r2=.12)
for a in(-28,0,26):ball(p,mat('leaf','3f8f5a',.6,coat=.2),(-.45+a*.007,0,1.42-abs(a)*.003),(.07,.03,.27),(0,a,0),16)
box(p,BL,(.38,0,.945),(.62,.45,.09),.02);box(p,W,(.36,0,1.025),(.56,.42,.07),.02)
# кіт
p=empty('tvaryny')
ball(p,FUR,(0,.12,-.42),(.56,.56,.72));ball(p,FUR,(0,-.08,.5),(.5,.45,.43));ball(p,FURL,(0,-.33,-.25),(.3,.2,.46));ball(p,FURL,(0,-.44,.36),(.22,.13,.13))
for s in(-1,1):
    cyl(p,FUR,(s*.3,-.02,.93),.2,.42,(0,s*12,0),.03,4,.02);cyl(p,mat('ear','c9a3a0',.8,coat=0),(s*.295,-.09,.91),.12,.28,(0,s*12,0),.01,4,.015)
    ball(p,EYE,(s*.19,-.455,.55),(.085,.05,.075),(0,s*-12,0),18);ball(p,K2,(s*.19,-.5,.55),(.022,.02,.062),s=12)
    ball(p,FUR,(s*.24,-.42,-.62),(.13,.13,.46),s=18);ball(p,FURL,(s*.24,-.5,-1.03),(.15,.2,.11),s=18)
    for j in range(3):cyl(p,W,(s*.38,-.5,.36+(j-1)*.05),.007,.42,(0,90+s*(j-1)*12,s*-14),0,5)
ball(p,mat('nose','b9707a',.4),(0,-.56,.42),(.045,.03,.032),s=12)
tor(p,RD,(0,-.02,.13),.36,.05,(8,0,0));cyl(p,BR,(0,-.44,.0),.085,.03,(90,0,0),.01,20)
cu=bpy.data.curves.new('tail','CURVE');cu.dimensions='3D';cu.bevel_depth=.1;cu.bevel_resolution=4;cu.use_fill_caps=True;sp=cu.splines.new('BEZIER');sp.bezier_points.add(2)
for b,c in zip(sp.bezier_points,[(.3,.45,-.98),(.95,.2,-.85),(.72,-.35,-1.0)]):b.co=c;b.handle_left_type=b.handle_right_type='AUTO'
o=bpy.data.objects.new('tail',cu);S.collection.objects.link(o);o.data.materials.append(FUR);o.parent=p;ball(p,FURL,(.72,-.35,-1.0),(.105,.105,.105),s=16)
# роликовий масажер
p=empty('krasa')
tor(p,K,(0,0,.1),.78,.17,(90,0,0),48,14);tor(p,ST,(0,-.13,.1),.78,.06,(90,0,0),48,8);cyl(p,K,(0,0,-.52),.36,1.5,(0,90,0),.1)
for i in range(6):x=-.55+i*.22;tor(p,BL if i%2 else SCR,(x,0,-.52),.37,.08,(0,90,0),28,10)
cyl(p,ST,(0,-.18,.88),.1,.06,(90,0,0),.02,24)
# ракета
p=empty('dity')
bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24,radius=1,location=(0,0,.12));o=bpy.context.object
for v in o.data.vertices:
    z=v.co.z;k=.5 if z<0 else .5*(1-z**2.2)**.5/max(1e-4,(1-z*z)**.5) if z<.999 else .5
    v.co.x*=k;v.co.y*=k;v.co.z=max(z*1.18,-.95)
fin(p,W);prev=o
bpy.ops.mesh.primitive_cone_add(vertices=40,radius1=.355,radius2=.02,depth=.56,location=(0,0,1.13));fin(p,RD,bev=.03)
tor(p,ST,(0,0,.86),.355,.035,(0,0,0),40,8);tor(p,RD,(0,0,-.45),.44,.05,(0,0,0),40,8)
tor(p,ST,(0,-.49,.3),.21,.05,(90,0,0),32,10);ball(p,SCR,(0,-.46,.3),(.2,.08,.2))
for a in(0,120,240):
    q=empty('fin%d'%a);o=prism(p,RD,[(.36,-.35),(.44,.05),(.86,-.72),(.84,-1.05),(.36,-.82)],-.05,.05,.03);o.rotation_euler=(0,0,R(a+30));bpy.data.objects.remove(q)
cyl(p,K,(0,0,-.94),.3,.2,(180,0,0),.02,32,.22);ball(p,GLOW,(0,0,-1.2),(.17,.17,.34));ball(p,mat('flame2','ff6a1f',.4,em=2),(0,0,-1.12),(.22,.22,.24))
# бот-помічник (лише картинка)
p=empty('bot')
box(p,W,(0,0,.35),(1.7,1.15,1.25),.42,seg=8);box(p,K,(0,-.5,.36),(1.32,.26,.86),.24,seg=6)
for s in(-1,1):
    ball(p,SCR,(s*.3,-.63,.42),(.13,.05,.19),s=20);cyl(p,BL,(s*.9,0,.35),.27,.2,(0,90,0),.06);ball(p,W,(s*.92,-.1,-.75),(.17,.17,.3),(0,s*-22,0))
tor(p,SCR,(0,-.62,.17),.13,.028,(90,0,0),24,8);box(p,K,(0,-.63,.25),(.34,.06,.15),.01)
cyl(p,ST,(0,0,1.1),.045,.34,bev=0,v=14);ball(p,GLOW,(0,0,1.34),(.14,.14,.14),s=20)
ball(p,W,(0,0,-.72),(.62,.5,.5));box(p,BL,(0,-.46,-.7),(.44,.12,.26),.06);cyl(p,K,(0,0,-.29),.3,.12,bev=.03)
# parcel
p=empty('box');L=1.5;H=1.15;T=.06
box(p,CR,(0,0,-H/2+T/2),(2*L,2*L*.72,T),.01)
D=L*.72
for s in(-1,1):
    box(p,CR,(0,s*(D-T/2),0),(2*L,T,H),.012);box(p,CR,(s*(L-T/2),0,0),(T,2*D-2*T,H),.012)
    box(p,CI,(0,s*(D-T*1.05),0),(2*L-2*T,.01,H-T),0);box(p,CI,(s*(L-T*1.05),0,0),(.01,2*D-2.4*T,H-T),0)
    # flaps: origin at hinge
    for n,loc,dim,ax in (('F'+('n' if s<0 else 'p')+'y',(0,s*D,H/2),(2*L,D,.04),'y'),('F'+('n' if s<0 else 'p')+'x',(s*L,0,H/2-.045),(L*.7,2*D-.05,.04),'x')):
        f=empty(n);f.parent=p;f.location=loc
        box(f,CR,(0,-s*dim[1]/2,0) if ax=='y' else (-s*dim[0]/2,0,0),dim,.012)
        if ax=='y':box(f,PK,(0,-s*dim[1]/2,.024),(.42,dim[1],.012),0)
box(p,PK,(0,-D-.008,.32),(.42,.016,H*.45),0)
box(p,W,(.85,-D-.01,-.1),(.9,.02,.55),.01)
for i in range(3): box(p,K,(.78-.0*i,-D-.024,.06-i*.13),(.6-.12*i,.01,.05),0)
# wordmark
font=bpy.data.fonts.load('/tmp/d-store/Unbounded-750.ttf');word=empty('word');x=0;objs=[]
kern={'-':.02}
for i,ch in enumerate('D-Store'):
    c=bpy.data.curves.new('L%d'%i,'FONT');c.body=ch;c.font=font;c.size=2;c.extrude=.2;c.bevel_depth=.075;c.bevel_resolution=4;c.resolution_u=8;c.offset=-.035
    o=bpy.data.objects.new('L%d'%i,c);S.collection.objects.link(o)
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get()
    me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));bpy.data.objects.remove(o)
    xs=[v.co.x for v in me.vertices];ys=[v.co.y for v in me.vertices];w=max(xs)-min(xs);cx=(max(xs)+min(xs))/2
    cy=.7
    for v in me.vertices:v.co.x-=cx;v.co.y-=cy
    n=bpy.data.objects.new('L%d'%i,me);S.collection.objects.link(n);n.rotation_euler=(R(90),0,0);n.location=(x+w/2,0,0);x+=w+.1;n.parent=word;objs.append(n)
stops=[(0,'2b7bff'),(.18,'14c3dc'),(.34,'3ecf7a'),(.5,'ffd02b'),(.64,'ff8a34'),(.8,'ff4f93'),(1,'8a4dff')]
def grad(t):
    t=min(1,max(0,t))
    for (a,ca),(b,cb) in zip(stops,stops[1:]):
        if t<=b:
            k=(t-a)/(b-a);A,B=lin(ca),lin(cb);return [A[j]*(1-k)+B[j]*k for j in range(3)]+[1]
gm=bpy.data.materials.new('grad');gm.use_nodes=True;b=gm.node_tree.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=.18;b.inputs['Coat Weight'].default_value=1
vc=gm.node_tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='Col';gm.node_tree.links.new(vc.outputs[0],b.inputs['Base Color'])
for n in objs:
    n.location.x-=x/2;me=n.data
    ca=me.color_attributes.new('Col','FLOAT_COLOR','POINT')
    for v in me.vertices:
        ca.data[v.index].color=grad((n.location.x+v.co.x+x/2)/x+(v.co.y)*.09)
    me.materials.clear();me.materials.append(gm)
    for f in me.polygons:f.use_smooth=True
    bpy.context.view_layer.objects.active=n;n.select_set(True)
    m=n.modifiers.new('w','WEIGHTED_NORMAL') if False else None
    me.set_sharp_from_angle(angle=R(40)) if hasattr(me,'set_sharp_from_angle') else None
for o in list(S.objects):
    if o.type=='MESH' and o.modifiers and hasattr(o.data,'set_sharp_from_angle'): o.data.set_sharp_from_angle(angle=R(50))

bpy.context.view_layer.update()
for e in [o for o in S.objects if o.type=='EMPTY' and o.name!='word']:
    ch=[c for c in e.children if c.type in('MESH','CURVE')]
    if not ch: continue
    bpy.ops.object.select_all(action='DESELECT')
    for c in ch:c.select_set(True)
    bpy.context.view_layer.objects.active=ch[0]
    bpy.ops.object.convert(target='MESH')
    ch=[c for c in e.children if c.type=='MESH'];bpy.context.view_layer.objects.active=ch[0]
    bpy.ops.object.join();j=bpy.context.object;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);j.name=e.name+'_m'
bpy.ops.wm.save_as_mainfile(filepath='/tmp/d-store/d-store.blend')
# коробка й бот потрібні лише для картинок
for o in [x for x in S.objects if x.name in('box','bot') or x.name[:2] in('Fn','Fp') or x.name.startswith(('box_','bot_'))]:bpy.data.objects.remove(o)
bpy.ops.export_scene.gltf(filepath='/tmp/d-store/raw.glb',export_apply=True,export_yup=True,export_texcoords=False,export_vertex_color='MATERIAL',export_animations=False)
