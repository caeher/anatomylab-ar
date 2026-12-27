import os,sys
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(__file__))
from common import *
from mathutils import Vector,Matrix
from binary import *
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine='BLENDER_WORKBENCH'
sc.world=bpy.data.worlds.new('Slate')
sc.world.color=(.024,.032,.044)
sh=sc.display.shading
sh.light='STUDIO'
sh.color_type='VERTEX'
sh.background_type='WORLD'
sh.show_cavity=True
sh.cavity_type='BOTH'
sh.curvature_ridge_factor=1.1
sc.display.render_aa='8'
sc.view_settings.view_transform='Standard'


def obj(m):
    o=bpy.data.objects.new('view',m)
    sc.collection.objects.link(o)
    return o
cam=obj(bpy.data.cameras.new('ortho'))
cam.data.type='ORTHO'
sc.camera=cam


def geometry(p,f,c):
    m=bpy.data.meshes.new('surface')
    m.vertices.add(len(p))
    m.loops.add(f.size)
    m.polygons.add(len(f))
    m.vertices.foreach_set('co',np.ascontiguousarray(p,'f').ravel())
    m.loops.foreach_set('vertex_index',np.ascontiguousarray(f,'i').ravel())
    m.polygons.foreach_set('loop_start',np.arange(0,f.size,3,dtype='i'))
    m.update(calc_edges=True)
    m.polygons.foreach_set('use_smooth',np.ones(len(f),bool))
    col=m.color_attributes.new(name='Col',type='FLOAT_COLOR',domain='POINT')
    col.data.foreach_set('color',np.ascontiguousarray(np.c_[np.broadcast_to(c,p.shape),np.ones(len(p))],'f').ravel())
    m.color_attributes.active_color=col
    return obj(m)


def view(file,kind,axis,ar=False):
    for o in list(sc.objects):
        if o!=cam:
            bpy.data.objects.remove(o,do_unlink=True)
    bpy.data.orphans_purge(do_recursive=True)
    full=kind=='body'
    skull=kind=='skull'
    scale=1.94 if full else .94 if skull else .72
    width=1.60 if full else scale
    height=scale if full else .35 if skull else .38
    sc.render.resolution_percentage=100
    sc.render.resolution_x=int(2000*width/scale)
    sc.render.resolution_y=int(2000*height/scale)
    cam.data.ortho_scale=scale
    cam.location=(0,-4,0)
    cam.rotation_euler=(math.pi/2,0,0)
    def line(x,z,w,h,c):
        geometry(np.array([[x+i*w/2,-.42,z+j*h/2] for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]),np.array([[0,1,2],[0,2,3]]),c)
    def label(text,x,z,size):
        font=bpy.data.curves.new('caption','FONT')
        font.body=text
        font.align_x='CENTER'
        font.size=size
        o=obj(font)
        o.rotation_euler=(math.pi/2,0,0)
        o.location=x,-.48,z
    if full:
        line(0,-.86,1.52,.002,[.42,.49,.55])
        line(0,-.01,.003,1.7,[.56,.62,.68])
        for i in range(18):
            line(0,i*.1-.86,.058 if i%5==0 else .032,.002,[.7,.72,.74])
        for i,h in enumerate([1.696,1.62]):
            line(0,h-.86,1.52,.0016,[[.23,.62,.82],[.93,.54,.23]][i])
        label('1.70 m',0,.864,.026)
    for i,sex in enumerate(sexes):
        k=[1,S][i]
        center=(i-.5)*width/2
        label(['Male 169.6 cm','Female 162.0 cm (morphological adaptation)'][i],center,-height*.475,width*.0135)
        if ar:
            parts=decode(glb(sex))[1]
            pieces=[(p[:,[0,2,1]]*[1,-1,1],f,c) for gid,prims in parts.items() if full or 'pelvis' in gid for p,f,n,c in prims]
        else:
            X=get(sex)
            keep=[n for n in X if full or (skull and any(re.fullmatch(g['src'],n) for g in G if g["r"]==1)) or (kind=='pelvis' and n in ('Hip bone.l','Hip bone.r','Sacrum','Coccyx'))]
            pieces=[(*join([X[n] for n in keep]),[.78,.69,.51])]
        for p,f,c in pieces:
            for side in ([0,1] if skull else [axis]):
                q=p.copy()
                q[:,2]-=.86 if full else (1.581 if skull else .889)*k
                if side==1:
                    q=q[:,[1,0,2]]*[1,-1,1]
                if side==2:
                    q=q[:,[0,2,1]]*[1,-1,1]
                q[:,0]+=center+((side-.5)*.213 if skull else 0)
                geometry(q,f,c)
    sc.render.filepath=str(V/(file+'.png'))
    bpy.ops.render.render(write_still=True)
if '--ar' not in sys.argv:
    view('compare_pelvis_anterior','pelvis',0)
if '--ar' not in sys.argv:
    view('compare_pelvis_inferior','pelvis',2)
if '--ar' not in sys.argv:
    view('compare_skull','skull',0)
if '--ar' not in sys.argv:
    view('compare_front','body',0)
if '--ar' not in sys.argv:
    view('compare_side','body',1)
view('ar_compare_front','body',0,True)
view('ar_compare_pelvis','pelvis',0,True)


from kinematics import pose,transform
import colorsys,shutil
cat=read(C)
models={sex:decode(glb(sex))[1] for sex in sexes}


def plate(file,values,angle=0,subjects=sexes,mode='pose'):
    for o in list(sc.objects):
        if o!=cam: bpy.data.objects.remove(o,do_unlink=True)
    bpy.data.orphans_purge(do_recursive=True)
    rows=[]
    for sex in subjects:
        frames=pose(cat,sex,values)
        pieces=[]
        for i,g in enumerate(G):
            if mode=='jaw' and g['r']!=1 and not g['id'].startswith(('grp_spine_C','grp_joint_tmj')): continue
            p,f,n,c=models[sex][g['id']][0]
            q=transform(p.astype(float)*100,frames[g['pivot']])
            if mode=='explode':
                q+=(q.mean(0)-[0,85,0])*[.8,.32,.45]
                c=colorsys.hsv_to_rgb((i*.618034)%1,.76,.95)
            if mode=='pivots': c=c*.24
            q=q[:,[0,2,1]]*[1,-1,1]
            q=q@np.array(Matrix.Rotation(math.radians(angle),3,'Z')).T
            pieces.append((q,f,c))
        pts=np.vstack([q for q,f,c in pieces])
        if mode=='pivots':
            for p in P.values():
                x,y,z=p['centerCm'][sex]
                bpy.ops.mesh.primitive_uv_sphere_add(radius=.59,segments=12,ring_count=8)
                o=bpy.context.object
                a,b=mesh(o)
                bpy.data.objects.remove(o,do_unlink=True)
                pieces.append((a+[x,-25,y],b,[1,.31,.04]))
        rows.append((pieces,pts.min(0),pts.max(0)))
    width=sum(hi[0]-lo[0] for _,lo,hi in rows)*1.13
    bottom=min(lo[2] for _,lo,hi in rows)
    height=(max(hi[2] for _,lo,hi in rows)-bottom)*1.09
    scale=max(width,height)
    left=-width/2
    for pieces,lo,hi in rows:
        w=(hi[0]-lo[0])*1.13
        shift=[left+w/2-(lo[0]+hi[0])/2,0,-bottom-height/2.18]
        for q,f,c in pieces: geometry((q+shift)/100,f,c)
        left+=w
    cam.data.ortho_scale=scale/100
    sc.render.resolution_x=int(2200*width/scale)
    sc.render.resolution_y=int(2200*height/scale)
    sc.render.filepath=str(V/('v2_'+file+'.png'))
    bpy.ops.render.render(write_still=True)
    if file.startswith('ar_'): shutil.copyfile(sc.render.filepath,V/(file+'.png'))


plate('rest',{})
plate('elbow_knee',{'mov_elbow_flexion_L':92,'mov_knee_flexion_L':85},-68)
plate('shoulder',{'mov_shoulder_abduction_L':90})
plate('jaw',{'mov_tmj_open':30},-64,mode='jaw')
plate('ar_units_exploded',{},mode='explode')
plate('ar_pivots',{},mode='pivots')
for sex in sexes:
    plate('ar_pose_extremes_'+sex,{'mov_shoulder_abduction_R':168,'mov_elbow_flexion_L':135,
                                  'mov_knee_flexion_L':135,'mov_tmj_open':30},-32,[sex])


report=V/'verification_report.json'
if report.exists():
    d=read(report)
    d['outputs']=[r for r in d['outputs'] if not r['path'].endswith('.png')]
    for p in sorted(V.glob('*.png')):
        assert max(struct.unpack_from('>II',p.read_bytes(),16))>=1600
        d['outputs'].append(dict(path=p.relative_to(R).as_posix(),bytes=p.stat().st_size,sha256=sha(p)))
    dump(report,d)
