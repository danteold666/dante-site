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
W=mat('white','ffffff',.3);INK=mat('ink','1a1446',.3);PK=mat('pink','ff5fa2');BL=mat('blue','2f7bff');TL=mat('teal','19c8c4');YL=mat('yellow','ffc42e');OR=mat('orange','ff8a3c');VI=mat('violet','8a55f7');GR=mat('green','5ccf6d')
GL=mat('glow','c9b6ff',.4,em=.9);MT=mat('metal','dfe6f5',.18,.9);CR=mat('carton','f0b36c',.7,coat=0);CI=mat('cartonin','d8934a',.8,coat=0);CREAM=mat('cream','ffe3bd',.6)
# Z up, facing -Y. ~ 2 units tall each
# bunny lamp
p=empty('svitlo')
ball(p,GL,(0,0,-.5),(.62,.55,.55));ball(p,GL,(0,0,.32),(.6,.54,.52))
for s in (-1,1):
    ball(p,GL,(s*.24,0,1.05),(.15,.12,.48),(0,s*9,0));ball(p,PK,(s*.245,-.075,1.05),(.08,.07,.34),(0,s*9,0))
    ball(p,INK,(s*.2,-.5,.38),(.055,.04,.075),s=12);ball(p,PK,(s*.36,-.42,.22),(.09,.04,.06),s=12)
    ball(p,GL,(s*.42,-.32,-.92),(.24,.28,.16))
ball(p,PK,(0,-.54,.26),(.05,.04,.035),s=12)
tor(p,OR,(0,0,-.1),.42,.12)
box(p,OR,(.22,-.46,-.38),(.2,.12,.46),.05,(8,-8,0))
# saucepan
p=empty('kukhnya')
cyl(p,TL,(0,0,-.2),.85,.95,bev=.12,v=48);cyl(p,MT,(0,0,.33),.9,.12,bev=.05,v=48)
ball(p,TL,(0,0,.38),(.82,.82,.26));ball(p,YL,(0,0,.74),(.17,.17,.15))
for s in (-1,1): tor(p,YL,(s*.92,0,.02),.2,.075,(90,0,0),24,10)
# kids camera (cat)
p=empty('dity')
box(p,BL,(0,0,0),(1.8,.72,1.25),.26,seg=6)
for s in (-1,1): cyl(p,BL,(s*.58,0,.72),.3,.42,(0,s*12,0),bev=.08,v=4,r2=.06)
cyl(p,W,(-.12,-.38,-.05),.46,.22,(90,0,0),.05,40);cyl(p,INK,(-.12,-.5,-.05),.34,.12,(90,0,0),.04,40);ball(p,VI,(-.12,-.52,-.05),(.2,.1,.2));ball(p,W,(-.2,-.62,.04),(.05,.03,.05),s=12)
ball(p,YL,(.6,-.36,.32),(.12,.07,.12),s=16);cyl(p,PK,(.45,0,.66),.17,.16,bev=.04)
box(p,W,(.05,-.12,-.82),(1.0,.05,.62),.02,(-6,0,0));box(p,GR,(.05,-.165,-.86),(.8,.04,.38),.01,(-6,0,0));ball(p,YL,(.28,-.2,-.76),(.09,.02,.09),s=12)
# cat
p=empty('tvaryny')
ball(p,OR,(0,.1,-.42),(.62,.62,.68));ball(p,OR,(0,-.05,.45),(.62,.52,.5));ball(p,CREAM,(0,-.4,-.4),(.36,.2,.44));ball(p,CREAM,(0,-.47,.3),(.27,.14,.17))
for s in (-1,1):
    cyl(p,OR,(s*.38,0,.93),.24,.42,(0,s*16,0),.05,4,.03);cyl(p,PK,(s*.375,-.08,.9),.14,.28,(0,s*16,0),.02,4,.02)
    ball(p,INK,(s*.23,-.5,.52),(.075,.045,.1),s=16);ball(p,W,(s*.23-.02,-.545,.56),(.024,.015,.03),s=8);ball(p,CREAM,(s*.3,-.42,-1.0),(.2,.26,.14))
ball(p,PK,(0,-.61,.37),(.06,.04,.045),s=12)
tor(p,BL,(0,0,.02),.42,.075);ball(p,YL,(0,-.45,-.06),(.11,.1,.11),s=16)
cu=bpy.data.curves.new('tail','CURVE');cu.dimensions='3D';cu.bevel_depth=.13;cu.bevel_resolution=4;cu.use_fill_caps=True;sp=cu.splines.new('BEZIER');sp.bezier_points.add(2)
for b,c in zip(sp.bezier_points,[(.3,.5,-.85),(1.0,.35,-.7),(.95,.3,.15)]): b.co=c;b.handle_left_type=b.handle_right_type='AUTO'
o=bpy.data.objects.new('tail',cu);S.collection.objects.link(o);o.data.materials.append(OR);o.parent=p;ball(p,CREAM,(.95,.3,.17),(.135,.135,.135),s=16)
# cabinet
p=empty('poryadok')
box(p,VI,(0,0,0),(1.4,.9,2.1),.1)
for i,(c) in enumerate((PK,YL,TL)):
    z=.62-i*.62;yy=-.47-(.22 if i==1 else 0)
    box(p,c,(0,yy,z),(1.18,.5 if i==1 else .16,.5),.06);ball(p,W,(0,yy-(.27 if i==1 else .1),z),(.08,.08,.08),s=16)
for sx in(-1,1):
    for sy in(-1,1):cyl(p,YL,(sx*.5,sy*.28,-1.14),.09,.24,bev=.02,v=16)
# car
p=empty('avto')
box(p,PK,(0,0,-.2),(2.3,1.1,.55),.2,seg=6);box(p,PK,(-.1,0,.25),(1.25,.95,.62),.22,seg=6)
box(p,INK,(-.1,-.03,.28),(1.02,.96,.36),.12);box(p,INK,(-.1,0,.28),(1.29,.74,.36),.12);box(p,PK,(-.12,0,.27),(.12,1.0,.45),.02)
for sx in(-1,1):
    for sy in(-1,1):
        cyl(p,INK,(sx*.68,sy*.5,-.45),.32,.24,(90,0,0),.07,32);cyl(p,W,(sx*.68,sy*.6,-.45),.17,.08,(90,0,0),.03,24)
    ball(p,YL,(1.13,sx*.34,-.15),(.06,.13,.11),s=16);ball(p,OR,(-1.13,sx*.36,-.13),(.05,.11,.08),s=16)
box(p,YL,(-.1,0,.64),(.9,.7,.07),.03);box(p,TL,(-.2,0,.79),(.55,.5,.26),.05);box(p,W,(-.2,0,.79),(.1,.52,.28),.02)
# massager
p=empty('krasa')
tor(p,INK,(0,0,.1),.78,.17,(90,0,0),48,14);cyl(p,INK,(0,0,-.52),.36,1.5,(0,90,0),.1)
for i in range(6):
    x=-.55+i*.22;tor(p,BL if i%2 else TL,(x,0,-.52),.37,.085,(0,90,0),28,10)
ball(p,PK,(0,-.16,.88),(.13,.08,.13),s=16)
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
for i in range(3): box(p,INK,(.78-.0*i,-D-.024,.06-i*.13),(.6-.12*i,.01,.05),0)
# wordmark
font=bpy.data.fonts.load('/tmp/d-store/MontserratAlternates-ExtraBold.ttf');word=empty('word');x=0;objs=[]
kern={'-':.02}
for i,ch in enumerate('D-Store'):
    c=bpy.data.curves.new('L%d'%i,'FONT');c.body=ch;c.font=font;c.size=2;c.extrude=.2;c.bevel_depth=.075;c.bevel_resolution=4;c.resolution_u=8;c.offset=-.035
    o=bpy.data.objects.new('L%d'%i,c);S.collection.objects.link(o)
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get()
    me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));bpy.data.objects.remove(o)
    xs=[v.co.x for v in me.vertices];ys=[v.co.y for v in me.vertices];w=max(xs)-min(xs);cx=(max(xs)+min(xs))/2
    cy=.7
    for v in me.vertices:v.co.x-=cx;v.co.y-=cy
    n=bpy.data.objects.new('L%d'%i,me);S.collection.objects.link(n);n.rotation_euler=(R(90),0,0);n.location=(x+w/2,0,0);x+=w+.07;n.parent=word;objs.append(n)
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
bpy.ops.export_scene.gltf(filepath='/tmp/d-store/raw.glb',export_apply=True,export_yup=True,export_texcoords=False,export_vertex_color='MATERIAL',export_animations=False)
