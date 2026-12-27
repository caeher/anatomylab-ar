# Supplemental checks against the masters and Blender's actual glTF importer.
import os,sys
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(__file__))
from motion_checks import neighbors
from binary import *

cat=read(C)
names={g['groupId']:g['sourceMeshes'][0] for g in cat['groups']}
X=get('male')
Y=get('female')
checks=[]


def check(key,sex,ok,value,expected,note='',unit=''):
    checks.append(dict(id=key,target=sex+'_ar',status='PASS' if ok else 'FAIL',
                       measured=value,expected=expected,tolerance=None,unit=unit,note=note))
    if not ok: print(checks[-1],flush=True)


def points(g,data=X):
    return data[names[g]][0][:,[0,2,1]]*[100,100,-100]


# Use the published joint axis to select the articular envelope. The point
# along a cylinder axis is arbitrary, so measure perpendicular displacement.
def cylinder(q,u,c,name):
    u=u/norm(u)
    t=np.cross(u,[0,0,1]); t/=norm(t)
    if t[1]<0:t=-t
    w=np.cross(u,t)
    if w[2]<0:w=-w
    r=(q-c)@np.array([u,t,w]).T
    x,y,z=r.T
    if 'knee' in name:
        mask=(abs(x)>1.6)&(abs(x)<3)&(y<1)&(z<1)&(norm(r[:,1:])>1.8)
    elif 'elbow' in name:
        mask=(abs(x)<.9)&(y<.1)
    else:
        mask=(abs(x)<.9)&(y>1.2)&(abs(z)<1.55)
    q=r[mask,1:]
    # Each axial slice has a separate radius but a common center.
    bins=np.floor(x[mask]/.25).astype(int)
    radii=(bins[:,None]==np.unique(bins)).astype(float)
    a,b=np.linalg.lstsq(np.c_[2*q,radii],(q*q).sum(1),rcond=None)[0][:2]
    return c+t*a+w*b


def rib(k,q):
    i=int(k.split('_')[2])
    x=abs(q[:,0])
    q=q[x<x.min()+.5]
    upper='C7' if i==1 else 'T'+str(i-1)
    lower='T'+str(i)
    surfaces=['grp_spine_'+upper,'grp_spine_'+lower,'grp_disc_'+upper+'_'+lower]
    distances=[]
    for g in surfaces:
        t=tree(points(g),X[names[g]][1])
        distances.append([t.find_nearest(p)[3] for p in q])
    dist=np.min(distances,0)
    return q[dist<dist.min()+.12].mean(0)


def fit(node,fit,c):
    a,b=next(neighbors(node))
    if fit=='rib_head_contact':
        return rib(node,points(b)),b
    if fit.startswith('cylinder'):
        g=b if 'ankle' in node else a
        axis=next(d['axis'] for m in cat['movements'] for d in m['drives'] if d['pivotNode']==node)
        return cylinder(points(g),axis,c,node),g
    if 'wrist' in node:
        a,b='grp_hand_capitate_'+node[-1],'grp_hand_lunate_'+node[-1]
    if 'C0' in node: a,b=b,a
    t=tree(points(b),X[names[b]][1])
    q=points(a)
    dist=np.array([t.find_nearest(x)[3] for x in q])
    q=q[dist<=dist.min()+.25]
    if fit=='contact_centroid': return q.mean(0),a
    return np.linalg.lstsq(np.c_[2*q,np.ones(len(q))],(q*q).sum(1),rcond=None)[0][:3],a


def transfer(g,c):
    p=points(g)
    # Corresponding local articular patch on the adapted female master.
    dist=norm(p-c)
    mask=dist<=dist.min()+.7
    a=p[mask]
    b=points(g,Y)[mask]
    q=a-a.mean(0)
    u,s,v=np.linalg.svd(q.T@(b-b.mean(0)))
    return b.mean(0)+(c-a.mean(0))@u@v*(s.sum()/(q*q).sum())


for template,_,method,*_ in J['pivots']:
    if method not in ('contact_centroid','rib_head_contact') and not method.startswith(('sphere_','cylinder_')): continue
    if method=='sphere_head': continue  # stricter 2 mm test in 05
    for side in ('LR' if '{S}' in template else ['']):
        node=template.format(S=side)
        centers=P[node]['centerCm']
        measured,g=fit(node,method,np.array(centers['male']))
        for sex,q in zip(sexes,[measured,transfer(g,measured)]):
            error=norm(q-centers[sex])
            check('pivot_position',sex,error<=.3,error,.3,node+' '+method,'cm')

for sex in sexes:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(glb(sex)))
    objects={o.name:o for o in bpy.context.scene.objects}
    root='Skeleton_'+sex.title()+'_Root'
    expected={k:(p['parent'] or root,'EMPTY') for k,p in P.items()}
    expected.update({g['id']:(g['pivot'] or root,'MESH') for g in G})
    actual={k:(o.parent.name if o.parent else None,o.type) for k,o in objects.items() if k!=root}
    check('roundtrip_nodes',sex,actual==expected and root in objects,len(objects),411)
    tris=sum(len(o.data.loop_triangles) for o in objects.values() if o.type=='MESH')
    want=next(s['triangles'] for s in cat['skeletons'] if s['sex']==sex)
    check('roundtrip_geometry',sex,tris==want,tris,want)
    error=max(norm(np.array(o.matrix_world)-np.eye(4)).max() for o in objects.values() if o.type=='MESH')
    check('roundtrip_rest',sex,error<=1e-6,error,1e-6,unit='m')

if '--preview' not in sys.argv:
    path=V/'verification_report.json'
    report=read(path)
    report['deviations']=list(dict.fromkeys(report['deviations']+[
        'Linear vertex colors use 1.04 exposure to retain the 4.6 luminance range with interior geometry.',
        'A short orbital edge is subdivided to keep shared vertices within 4 mm of all adjoining skull surfaces.']))
    report['sampling']={'clearance':'Opposing master surfaces at driven joints, up to 768 vertex probes per side per pose, ray parity.',
                        'floor':'All exported vertices in each sampled pose, cm.',
                        'centers':'World translations from GLB vs 8.8, plus master fits. Coaxial fits use the published axis.'}
    report['checks']=[r for r in report['checks'] if r.get('stage')!='roundtrip']
    report['checks'].extend(dict(r,stage='roundtrip') for r in checks)
    report['overall']='FAIL' if any(r['status']=='FAIL' for r in report['checks']) else 'PASS'
    dump(path,report)
assert all(r['status']=='PASS' for r in checks)
print('Roundtrip PASS',len(checks))
