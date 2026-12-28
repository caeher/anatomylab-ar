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
regions=['region_01_head_neck', 'region_02_spine', 'region_03_thorax', 'region_04_shoulder_arms', 'region_05_hands', 'region_06_pelvis', 'region_07_thighs_legs', 'region_08_feet', 'region_09_cartilage_joints']

def expand_groups():
    for family in read(D/'ar_groups.json')['families']:
        for row in family.get('each',[{}]):
            for side in ('LR' if 'gen' in family else ['']):
                fields=dict(row,S=side,s=side.lower(),lado=('izquierd' if side=='L' else 'derech')+family.get('gen',''))
                def fill(x):
                    if isinstance(x,list): return [fill(v) for v in x]
                    return x.format(**fields) if isinstance(x,str) else x
                g={k:fill(v) for k,v in family.items() if k!='each'}
                g['region']=regions[g['r']-1]
                g['also']=[regions[i-1] for i in g.get('also',[])]
                g['side']={'L':'left','R':'right','':'midline'}[side]
                if side: g['en']+=' ? '+g['side'].title()
                yield g

G=list(expand_groups())
J=read(D/'joints.json')
P={}
for name,parent,fit,m,f in J['pivots']:
    for side in ('LR' if '{S}' in name else ['']):
        mirror=np.array([-1 if side=='R' else 1,1,1])
        key=name.format(S=side)
        P[key]=dict(node=key,parent=parent and parent.format(S=side),
                    centerCm=dict(male=(mirror*m).tolist(),female=(mirror*f).tolist()))
assert len(G)==271 and len(P)==137
def load(p=B):
    assert sha(B)==H and bpy.app.version[:3]==(5,3,1)
    bpy.ops.wm.open_mainfile(filepath=str(p))
    return {o['Fuente']:o for o in bpy.data.objects if o.type=='MESH'}


def inventory(O):
    out=[]
    for n,o in sorted(O.items()):
        ids=[g['id'] for g in G if re.fullmatch(g['src'],n)]
        excluded=bool(re.fullmatch(r"(Malleus|Incus|Stapes)\.[lr]",n))
        assert len(ids)==(0 if excluded else 1),n
        row=dict(source=n,nameEs=o.name,side=o.get('Lado'),sourceRegionPath=o['Región'],groupId=next(iter(ids),None))
        if excluded: row["exclusionReason"]="ear_ossicle"
        out.append(row)
    assert len(out)==320 and sum(r['groupId'] is not None for r in out)==314 and sum(r.get('exclusionReason')=='ear_ossicle' for r in out)==6 and all(sum(r['groupId']==g['id'] for r in out)==g['meshes'] for g in G)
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

def ancestry(node):
    while node:
        yield node
        node=P[node]['parent']

# The toe definitions precede the hips in the contract.
P=dict(sorted(P.items(),key=lambda x:len(list(ancestry(x[0])))))


def loc(en,es):
    return dict(en=en,es=es)


def drives(m,side):
    for raw in m['drives']:
        if 'chain' in raw:
            chain=J['spineWeights'][raw['chain']]
            weights=chain[raw['weights']]
            for level,w in zip(chain['levels'],weights):
                for prefix,factor in [('spine',1),('disc',raw['discFactor'])]:
                    key='pivot_'+prefix+'_'+level
                    if key in P:
                        k=factor*w/sum(weights)
                        yield dict(pivotNode=key,axis=raw['axis'],atMin=m['min']*k,atMax=m['max']*k)
            continue
        for s in ('LR' if '{LR}' in raw['pivot'] else [side]):
            d=raw.copy()
            d['pivotNode']=d.pop('pivot').format(S=s,LR=s)
            if s=='R':
                for key in ('axis','translateAtMin','translateAtMax'):
                    if key in d:
                        d[key]=(np.array(d[key])*([1,-1,-1] if key=='axis' else [-1,1,1])).tolist()
                if 'curve' in d:
                    d['curve']=[[a,b,[-x,y,z]] for a,b,(x,y,z) in d['curve']]
            yield d


def expand_joints():
    motions=[]
    joints=[]
    for m in J['movements']+J['macros']:
        for s in ('LR' if '{S}' in m['id'] else ['']):
            ds=list(drives(m,s))
            companions=[]
            for raw in m['companions']:
                c=raw.copy()
                c['movementId']=c.pop('movement').format(S=s)
                companions.append(c)
            # At 20 degrees of knee flexion the toes otherwise penetrate
            # the floor by 2.8 cm. Companions are intentionally non-recursive.
            if m['id']=='mov_knee_flexion_{S}':
                companions.append(dict(movementId='mov_ankle_dorsiflexion_'+s,hold=10))
            name=loc(m['en'],m['es'])
            kind='composite' if len(ds)!=1 else 'rotation' if 'axis' in ds[0] else 'translation'
            row=dict(movementId=m['id'].format(S=s),jointId=m.get('joint','').format(S=s) or None,
                     name=name,type=kind,unit=m['unit'],positiveName=loc(*m['pos']) if 'pos' in m else name,
                     negativeName=loc(*m['neg']) if m.get('neg') else None,
                     min=m['min'],max=m['max'],default=m['default'],anatomicalAtRest=m.get('anatomicalAtRest',0),
                     defaultSpeed=m['speed'],step=m['step'],drives=ds,companions=companions,
                     reference=dict(text=m.get('ref','Grip macro'),status=m.get('refStatus','to_verify')))
            if 'limitNote' in m: row['limitNote']=loc(*m['limitNote'])
            motions.append(row)
    for j in J['joints']:
        for s in ('LR' if '{S}' in j['id'] else ['']):
            key=j['id'].format(S=s)
            ms=[m for m in motions if m['jointId']==key]
            pivots=list(dict.fromkeys(d['pivotNode'] for m in ms for d in m['drives']))
            moved=[g['id'] for g in G if set(pivots).intersection(ancestry(g['pivot']))]
            joints.append(dict(jointId=key,name=loc(j['en'],j['es']),laterality={'L':'left','R':'right','':'midline'}[s],
                               pivotNodes=pivots,movementIds=[m['movementId'] for m in ms],movedGroupIds=moved))
    return joints,motions
