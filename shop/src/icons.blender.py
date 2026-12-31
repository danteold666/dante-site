import bpy,math,sys
TOYS=['instrumenty','avto','turyzm','elektronika','svitlo','kukhnya','poryadok','tvaryny','krasa','dity'];ROT={'instrumenty':-18,'avto':34,'turyzm':28,'svitlo':0}
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath='/tmp/d-store/d-store.blend');S=bpy.context.scene;R=math.radians;D=bpy.data
w=D.worlds.new('w');S.world=w;w.use_nodes=True;b=w.node_tree.nodes['Background'];b.inputs[0].default_value=(.75,.83,1,1);b.inputs[1].default_value=.6
for l,e,s in(((-5,-7,8),700,4),((7,-5,3),350,3),((0,6,5),400,4)):
    d=D.lights.new('a','AREA');d.energy=e;d.size=s;o=D.objects.new('a',d);S.collection.objects.link(o);o.location=l;o.rotation_euler=(-Vector(l)).to_track_quat('-Z','Y').to_euler()
c=D.cameras.new('c');c.type='ORTHO';co=D.objects.new('c',c);S.collection.objects.link(co);S.camera=co;co.location=(0,-12,3.2);co.rotation_euler=(R(75),0,0)
S.render.engine='CYCLES';S.cycles.samples=96;S.cycles.use_denoising=False;S.render.film_transparent=True;S.view_settings.view_transform='Standard'
roots=[o for o in S.objects if o.type=='EMPTY' and o.parent is None]
for n,a in(('Fny',-120),('Fpy',115)):D.objects[n].rotation_euler.x=R(-a)
for n,a in(('Fnx',115),('Fpx',-115)):D.objects[n].rotation_euler.y=R(-a) 
def vis(o,v):
    o.hide_render=not v
    for k in o.children:vis(k,v)
def shot(n,rx,ry,sc,rot,f=None):
    for r in roots:vis(r,r.name==n)
    D.objects[n].rotation_euler=(0,0,R(rot));bpy.context.view_layer.update()
    if n=='word':co.location=(0,-12,0);co.rotation_euler=(R(90),0,0)
    else:
        P=[m.matrix_world@Vector(q) for m in D.objects[n].children_recursive if m.type=='MESH' for q in m.bound_box];cz=(max(p.z for p in P)+min(p.z for p in P))/2;cx=(max(p.x for p in P)+min(p.x for p in P))/2
        co.location=(cx,-12,3.2+cz);co.rotation_euler=(R(75),0,0)
    c.ortho_scale=sc;S.render.resolution_x=rx;S.render.resolution_y=ry;S.render.filepath=f'/tmp/d-store/i_{n}.png';bpy.ops.render.render(write_still=True)
only=sys.argv[sys.argv.index('--')+1].split(',') if '--' in sys.argv else TOYS+['bot','box','word']
for n in TOYS:
    if n in only:shot(n,420,420,3.2 if n=='turyzm' else 2.95,ROT.get(n,24))
if 'bot' in only:shot('bot',320,320,3.0,14)
if 'box' in only:shot('box',560,460,6.4,24)
W=[m.matrix_world@Vector(q) for m in D.objects['word'].children for q in m.bound_box];ww=max(p.x for p in W)-min(p.x for p in W);print('WW',ww)

if 'word' in only:S.cycles.samples=120;shot('word',1000,220,ww*1.03,0)
