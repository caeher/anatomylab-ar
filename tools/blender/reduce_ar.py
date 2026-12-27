from binary import *


def compact(p,f):
    i,j=np.unique(f.flatten(),return_inverse=True)
    return p[i],j.reshape(-1,3)


def reduce(p,f,count,skull=False):
    center=p.mean(0) if not skull else np.zeros(3)
    scale=1000 if not skull else 1
    p=(p-center)*scale
    m=bpy.data.meshes.new('work')
    m.from_pydata(p.tolist(),[],f.tolist())
    m.update()
    o=bpy.data.objects.new('work',m)
    bpy.context.collection.objects.link(o)
    if skull:
        bpy.context.view_layer.objects.active=o
        m.remesh_voxel_size=.001
        bpy.ops.object.voxel_remesh()
        m=o.data
        # Remove deep internal surfaces using outside visibility.
        from visibility import visible
        from shell import surface
        p,f=mesh(o)
        bpy.data.objects.remove(o,do_unlink=True)
        q,r=surface(p[visible(p,f)])
        return reduce(q,r,count)
    mod=o.modifiers.new('Collapse','DECIMATE')
    mod.use_collapse_triangulate=True
    mod.ratio=min(1,(count+1)/len(f))
    out=mesh(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o,do_unlink=True)
    bpy.data.meshes.remove(m)
    return compact(out[0]/scale+center,out[1])


def sphere(k):
    z=1-2*(np.arange(k)+.5)/k
    r=np.sqrt(1-z*z)
    a=np.arange(k)*2.39996323
    return np.c_[r*np.cos(a),r*np.sin(a),z]


def sources(X,g):
    return sorted(n for n in X if re.fullmatch(g['src'],n))


outer=[g for g in G if re.match('grp_skull_(frontal|parietal|temporal|occipital|sphenoid|maxilla|zygomatic|nasal)',g['id'])]


def build(X):
    groups={}
    provenance={}
    high=[X[sources(X,g)[0]] for g in outer]
    p,f=reduce(*join(high),sum(g['tris'] for g in outer),True)
    ts=[tree(*h) for h in high]
    labels=np.array([np.argmin([t.find_nearest(x)[3] for t in ts]) for x in p[f].mean(1)])
    for g in G:
        gid=g['id']
        parts=[]
        names=sources(X,g)
        if g in outer:
            parts.append(('Mat_Bone',*compact(p,f[labels==outer.index(g)])))
        else:
            budget=g['tris']
            weights=[]
            for n in names:
                a,b=X[n]
                weights.append(0 if n.startswith('Nucleus') else norm(normals(a,b)).sum()**.85)
            counts=np.array(weights)/sum(weights)*(budget-24*len(names))/2
            counts=np.diff(np.rint(np.r_[0,counts.cumsum()])).astype(int)*2+24
            for n,count in zip(names,counts):
                a,b=X[n]
                tooth=n.startswith(('Upper','Lower'))
                if tooth:
                    z=a[:,2]
                    w=(z-z.min())/np.ptp(z)
                    a,b=compact(a,b[((w if n.startswith('Upper') else 1-w)[b].min(1)<.59)])
                u,v=reduce(a,b,count)
                while len(v)<24:
                    count+=2
                    u,v=reduce(a,b,count)
                parts.append(('Mat_Teeth' if tooth else 'Mat_Cartilage' if '09' in g['region'] else 'Mat_Bone',u,v))
                assert len(v)>=24,n
        provenance[gid]=[name for name,(_,a,b) in zip(names,parts) for _ in a]
        groups[gid]=[(m,*join([(a,b) for mat,a,b in parts if mat==m])) for m in sorted(set(t[0] for t in parts))]
        print(gid,sum(len(v) for _,u,v in parts),flush=True)
    cache('provenance',provenance)
    return groups
