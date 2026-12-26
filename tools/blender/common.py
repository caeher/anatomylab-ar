from measures import *
import bpy,hashlib,json,re,os,sys,pickle,struct
from pathlib import Path
from mathutils.bvhtree import BVHTree
D=Path(__file__).resolve().parent
R=D.parents[1]
T=Path(os.environ['TEMP'])/'bones_ar_build'
V=R/'renders/verification'
A=R/'assets/3d/ar'
M=A.parent/'master/Esqueleto_femenino_1a1.blend'
C=R/'assets/data/anatomy_catalog.json'
B=R/'Esqueleto humano.blend'
H='f62632b8d15d5f5319414c80e2355d3db8016da53667078a5a2abe18047d0836'
S=1.620/1.6962
seed=20261226
for p in [T,V,A,M.parent,C.parent]:
    p.mkdir(exist_ok=True,parents=True)


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def dump(p,x):
    p.write_text(json.dumps(x,ensure_ascii=False,indent=2,allow_nan=False,default=lambda v:v.tolist()),encoding='utf8')


def read(p):
    return json.loads(p.read_text(encoding='utf-8-sig'))
G=read(D/'ar_groups.json')
regions=sorted(set(g['region'] for g in G))


def load(p=B):
    assert sha(B)==H and bpy.app.version[:3]==(5,3,1)
    bpy.ops.wm.open_mainfile(filepath=str(p))
    return {o['Fuente']:o for o in bpy.data.objects if o.type=='MESH'}


def inventory(O):
    out=[]
    for n,o in sorted(O.items()):
        ids=[g['id'] for g in G if re.fullmatch(g['src'],n)]
        assert len(ids)<=1
        row=dict(source=n,nameEs=o.name,side=o.get('Lado'),sourceRegionPath=o['Región'],groupId=next(iter(ids),None))
        if not ids:
            assert re.fullmatch(r'(Incus|Stapes|Malleus)\.[lr]|Nucleus pulposus .+',n)
            row['exclusionReason']='ear_ossicle' if '.' in n and not n.startswith('Nucleus') else 'internal_nucleus_pulposus'
        out.append(row)
    assert len(out)==320 and all(sum(r['groupId']==g['id'] for r in out)==g['meshes'] for g in G)
    return out


def arr(seq,key,k,d='i'):
    a=np.empty(len(seq)*k,d)
    seq.foreach_get(key,a)
    return a.reshape(-1,k)


def mesh(o):
    return arr(o.data.vertices,'co',3,'f').astype(float)+o.location[:],arr(o.data.loop_triangles,'vertices',3)


def data(O):
    return {n:mesh(o) for n,o in O.items()}


def tree(p,f):
    return BVHTree.FromPolygons(p.tolist(),f.tolist(),all_triangles=True)
pairs="""Femur.l|Hip bone.l
Sacrum|Hip bone.l
Intervertebral disc L5-S1|Sacrum
Intervertebral disc L5-S1|Vertebra L5
Femur.l|Tibia.l
Tibia.l|Talus.l
Clavicle.l|Manubrium of sternum
Clavicle.l|Scapula.l
Humerus.l|Scapula.l
Atlas (C1)|Occipital bone
Mandible|Temporal bone.l
Fifth rib.l|Vertebra T5
Fifth rib.l|Costal cartilage of fifth rib.l
Humerus.l|Ulna.l
Radius.l|Scaphoid bone.l
Interpubic disc|Hip bone.l""".splitlines()


def contacts(X):
    out={}
    for pair in pairs:
        a,b=[X[n] for n in pair.split('|')]
        u,v=tree(*a),tree(*b)
        count=len(u.overlap(v))
        gap=0 if count else min(min(t.find_nearest(x)[3] for x in p) for t,p in [(u,b[0]),(v,a[0])])
        out[pair]=[gap*1000,count]
    return out


def marks(X):
    p=X['Femur.l'][0]
    q=X['Sacrum'][0]
    x,y,z=q.T
    return ((p[:,2]>p[:,2].max()-.045)&(p[:,0]<.105),np.where((abs(x)<.010)&(z>z.max()-.030),y,np.inf).argmin(),(abs(x)<.012)&(z<z.min()+.006))


def norm(a):
    return np.linalg.norm(a,axis=-1)


def stats(X,I,k):
    def width(n):
        return np.ptp(np.vstack([p for a,(p,f) in X.items() if re.fullmatch(n,a)])[:,0])*1000
    h,i,j=I
    p=X['Femur.l'][0]
    q=p[h]
    fit=np.linalg.lstsq(np.c_[2*q,np.ones(len(q))],(q*q).sum(1),rcond=None)[0]
    hc=fit[:3]
    a,f=X['Hip bone.l']
    t=a[f]
    angle,w=subpubic(t,k,hc)
    r=X['Sacrum'][0]
    sl=norm((r[i]-r[j].mean(0))[1:])*1000
    sw=width('Sacrum')
    bi=width('Hip bone..')
    sh=width('Scapula..')
    z=np.concatenate([p[:,2] for p,f in X.values()])
    u=p[p[:,2]<p[:,2].min()+.04]
    v=p[p[:,2]>p[:,2].max()-.04]
    length=max(norm(u[:,None]-chunk).max() for chunk in np.array_split(v,20))
    return dict(stature=np.ptp(z)*1000,bi_iliac=bi,cavity_width=cavity_width(t,k,hc)*1000,subpubic_angle=angle,arch_width_20=w*1000,sacrum_width=sw,sacrum_length=sl,sacrum_ratio=sw/sl,hip_center_half=hc[0]*1000,femoral_head_d=2000*np.sqrt(fit[3]+hc@hc),femur_length=length*1000,shoulder_width=sh,thorax_width=width('.* rib..|Manubrium of sternum|Body of sternum|Xiphoid process'),pelvis_shoulder=bi/sh,mandible_width=width('Mandible'))


def cache(sex,X):
    with (T/sex).open('wb') as f:pickle.dump(X,f,5)


def get(sex):
    with (T/sex).open('rb') as f:return pickle.load(f)


def glb(s):
    return A/f'skeleton_{s}_ar.glb'
sexes=['male','female']
