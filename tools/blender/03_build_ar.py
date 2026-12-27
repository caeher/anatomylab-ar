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
    provenance=get('provenance')
    boundaries={}
    for g in outer:
        t=tree(*X[sources(X,g)[0]])
        for x in groups[g['id']][0][1]:
            boundaries.setdefault(tuple(x),[]).append(t)
    # A coarse orbital triangle can span the gap between maxilla and
    # sphenoid. Split its diagonal and let the intervening zygomatic
    # surface own the two corner triangles, avoiding a false triple suture.
    for side in 'LR':
        sph='grp_skull_sphenoid'
        zyg='grp_skull_zygomatic_'+side
        m,p,f=groups[sph][0]
        _,q,h=groups[zyg][0]
        t=tree(*X['Sphenoid bone'])
        for i,x in enumerate(p):
            if len(boundaries[tuple(x)])<3 or t.find_nearest(x)[3]<.006: continue
            fan=f[(f==i).any(1)]
            if len(fan)!=2 or not (q==x).all(1).any(): continue
            shared=set(fan[0]).intersection(fan[1])-{i}
            if len(shared)!=1: continue
            j=shared.pop()
            corners=set(fan.ravel())-{i,j}
            if not all((q==p[u]).all(1).any() for u in corners): continue
            mid=(x+p[j])/2
            extra=np.where(fan==j,len(q),fan)
            for u in corners|{i}:
                extra[fan==u]=np.where((q==p[u]).all(1))[0][0]
            q=np.vstack([q,mid])
            h=np.vstack([h,extra])
            p[i]=mid
        groups[zyg]=[(m,q,h)]
        provenance[zyg]=[sources(X,next(g for g in G if g['id']==zyg))[0]]*len(q)
    boundaries={}
    for g in outer:
        t=tree(*X[sources(X,g)[0]])
        for x in groups[g['id']][0][1]:
            boundaries.setdefault(tuple(x),[]).append(t)
    seam_points={}
    for key,surfaces in boundaries.items():
        if len(surfaces)<2: continue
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
            for x,name in zip(p,provenance[gid],strict=True):
                seam=tuple(x) if tuple(x) in seam_points else None
                if seam:
                    x=seam_points[seam]
                v,no,i,d=trees[name].find_nearest(x)
                a,b=X[name]
                tri=b[i]
                q=a[tri]
                w=np.linalg.lstsq((q[1:]-q[0]).T,np.array(v)-q[0],rcond=None)[0]
                offset=np.dot(x-v,no)
                cap=.0011 if g in outer else .0009
                links.append((name,tri,np.r_[1-w.sum(),w],offset if seam else np.clip(offset,-cap,cap),seam))
            items.append((mat,links,f))
        out[gid]=items
    return out


def evaluate(X,links,k):
    out={}
    seams={}
    surfaces={}
    for gid,items in links.items():
        out[gid]=[]
        for mat,refs,f in items:
            p=np.empty((len(refs),3))
            for i,(n,tri,w,d,key) in enumerate(refs):
                q=X[n][0][tri]
                normal=np.cross(q[1]-q[0],q[2]-q[0])
                p[i]=w@q+d*k*normal/max(norm(normal),1e-20)
                if key:
                    if n not in surfaces: surfaces[n]=tree(*X[n])
                    seams.setdefault(key,[]).append((p,i,surfaces[n]))
            out[gid].append((mat,p,f))
    for refs in seams.values():
        mid=np.mean([p[i] for p,i,t in refs],0)
        # Project shared corners into the intersection of the surface envelopes.
        for _ in range(80):
            changed=False
            for p,i,t in refs:
                v,_,_,d=t.find_nearest(mid)
                if d>.00396:
                    mid+=(np.array(v)-mid)*(1-.00395/d)
                    changed=True
            if not changed: break
        for p,i,t in refs:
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
        result.append((gid,g['pivot'],prims))
    return result
if sex=='male':
    links=correspondence(X,get('reduced'))
    cache('links',links)
else:
    links=get('links')
parts=evaluate(X,links,1 if sex=='male' else S)
# Filter both exports with an identical mask computed on both transfers.
other=evaluate(get('female' if sex=='male' else 'male'),links,S if sex=='male' else 1)
contributions={}
for gid,items in parts.items():
    for j,(mat,p,f) in enumerate(items):
        q=other[gid][j][1]
        keep=(norm(normals(p.astype('f'),f))>2.1e-10)&(norm(normals(q.astype('f'),f))>2.1e-10)
        # Blender removes duplicate polygons on import, including reversed copies.
        clean=f[keep]
        _,first=np.unique(np.sort(clean,axis=1),axis=0,return_index=True)
        clean=clean[np.sort(first)]
        refs=links[gid][j][1]
        names=[refs[i][0] for i in clean[:,0]]
        contributions[gid]={n:names.count(n) for n in sorted(set(names))}
        # Refine small exterior patches without changing their boundary.
        if gid.startswith('grp_skull_') and len(clean)<24:
            while len(clean)<24:
                # Use the same split on both transfers.
                k=0
                a,b,c=clean[k]
                u=len(p)
                p=np.vstack([p,p[clean[k]].mean(0)])
                clean[k]=[a,b,u]
                clean=np.vstack([clean,[b,c,u],[c,a,u]])
            contributions[gid]={names[0]:len(clean)}
        items[j]=(mat,*compact(p,clean))
dump(T/(sex+'_contributions.json'),contributions)
encode(glb(sex),'Skeleton_'+sex.title()+'_Root',bake(parts),sex)
doc,prims=decode(glb(sex))
p,f=join([a for v in prims.values() for a in v])
print(sex,len(f),p.min(0),p.max(0),glb(sex).stat().st_size)


