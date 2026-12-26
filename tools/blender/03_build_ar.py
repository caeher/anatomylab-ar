import os,sys
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(__file__))
from common import *
from reduce_ar import *
sex=sys.argv[sys.argv.index('--sex')+1]
X=get(sex)
if sex=='male' and '--reuse-reduction' not in sys.argv:
    cache('reduced',build(X))



def correspondence(X,groups):
    out={}
    shared=set(map(tuple,groups[G[0]['id']][0][1]))&set(map(tuple,groups[G[1]['id']][0][1]))
    # Alternating projection keeps the duplicated suture within both surfaces.
    seam_points={}
    surfaces=[tree(*join([X[n] for n in sources(X,g)])) for g in G[:2]]
    for key in shared:
        point=np.array(key)
        for _ in range(14):
            point=np.mean([t.find_nearest(point)[0][:] for t in surfaces],0)
        seam_points[key]=point
    for g in G:
        gid=g['id']
        names=sources(X,g)
        trees={n:tree(*X[n]) for n in names}
        items=[]
        for mat,p,f in groups[gid]:
            links=[]
            for x in p:
                seam=tuple(x) if tuple(x) in shared else None
                if seam:
                    x=seam_points[seam]
                name,(v,no,i,d)=min(((n,t.find_nearest(x)) for n,t in trees.items()),key=lambda r:r[1][-1])
                a,b=X[name]
                tri=b[i]
                q=a[tri]
                w=np.linalg.lstsq((q[1:]-q[0]).T,np.array(v)-q[0],rcond=None)[0]
                offset=np.dot(x-v,no)
                cap=.0011 if 'skull' in gid else .0009
                links.append((name,tri,np.r_[1-w.sum(),w],offset if seam else np.clip(offset,-cap,cap),seam))
            items.append((mat,links,f))
        out[gid]=items
    return out


def evaluate(X,links,k):
    out={}
    seams={}
    for gid,items in links.items():
        out[gid]=[]
        for mat,refs,f in items:
            p=np.empty((len(refs),3))
            for i,(n,tri,w,d,key) in enumerate(refs):
                q=X[n][0][tri]
                normal=np.cross(q[1]-q[0],q[2]-q[0])
                p[i]=w@q+d*k*normal/max(norm(normal),1e-20)
                if key:
                    seams.setdefault(key,[]).append((p,i))
            out[gid].append((mat,p,f))
    for refs in seams.values():
        mid=np.mean([p[i] for p,i in refs],0)
        for p,i in refs:
            p[i]=mid
    return out
palette=dict(Mat_Bone=('E6DBC2','8A7A62'),Mat_Teeth=('F2ECDD','A59C88'),Mat_Cartilage=('B4D0D4','6E898E'))


def bake(parts):
    t=tree(*join([(p,f) for a in parts.values() for m,p,f in a]))
    dirs=sphere(64)
    result=[]
    for g in G:
        gid=g['id']
        prims=[]
        for mat,p,f in parts[gid]:
            n=smooth(p,f)
            ao=[]
            for x,v in zip(p,n):
                rays=dirs*np.where(dirs@v>0,1,-1)[:,None]
                start=x+v*.00005
                ao.append(sum(t.ray_cast(start,d,.06)[0] is None for d in rays)/64)
            light,dark=[np.array(list(bytes.fromhex(h)))/255 for h in palette[mat]]
            rgb=dark+(light-dark)*np.array(ao)[:,None]**.8
            rgb*=((.925+.075*n[:,2])*(1+.04*np.sin(p@[57,73,95])))[:,None]
            c=((np.clip(rgb,0,1)+.055)/1.055)**2.4
            # Store the baked linear color on the Blender points before packing.
            mesh_data=bpy.data.meshes.new(gid+'_mesh')
            mesh_data.from_pydata(p.tolist(),[],f.tolist())
            col=mesh_data.color_attributes.new(name='Col',type='FLOAT_COLOR',domain='POINT')
            col.data.foreach_set('color',np.ascontiguousarray(np.c_[c,np.ones(len(p))],'f').ravel())
            prims.append((mat,p,f,n,arr(col.data,'color',4,'f')[:,:3]))
            bpy.data.meshes.remove(mesh_data)
        result.append((gid,g['region'],prims))
    return result
if sex=='male':
    links=correspondence(X,get('reduced'))
    cache('links',links)
else:
    links=get('links')
parts=evaluate(X,links,1 if sex=='male' else S)
# Filter both exports with an identical mask computed on both transfers.
other=evaluate(get('female' if sex=='male' else 'male'),links,S if sex=='male' else 1)
for gid,items in parts.items():
    for j,(mat,p,f) in enumerate(items):
        q=other[gid][j][1]
        keep=(norm(normals(p.astype('f'),f))>2.1e-10)&(norm(normals(q.astype('f'),f))>2.1e-10)
        # Blender removes duplicate polygons on import, including reversed copies.
        clean=f[keep]
        _,first=np.unique(np.sort(clean,axis=1),axis=0,return_index=True)
        items[j]=(mat,*compact(p,clean[np.sort(first)]))
encode(glb(sex),'Skeleton_'+sex.title()+'_Root',bake(parts))
doc,prims=decode(glb(sex))
p,f=join([a for v in prims.values() for a in v])
print(sex,len(f),p.min(0),p.max(0),glb(sex).stat().st_size)


