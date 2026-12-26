from binary import *


def signature(O):
    def obj(o):
        m=o.data
        return [o.name,sorted(c.name for c in o.users_collection),len(m.vertices),hashlib.sha256(arr(m.loops,'vertex_index',1).tobytes()+arr(m.polygons,'loop_start',1).tobytes()).hexdigest(),[s.name for s in m.materials if s]]
    return [inventory(O),{n:obj(o) for n,o in O.items()},[(c.name,sorted(t.name for t in c.children)) for c in bpy.data.collections],[(s.name,len(s.objects)) for s in bpy.data.scenes],bpy.data.lights.keys(),bpy.data.cameras.keys()]


def master(check):
    O=load()
    sig=signature(O)
    X=data(O)
    I=marks(X)
    male=stats(X,I,1)
    text=bpy.data.texts[0].as_string()
    O=load(M)
    Y=data(O)
    cache("male",X)
    cache("female",Y)
    check('preservation',sig==signature(O) and text in bpy.data.texts[0].as_string() and bpy.context.scene['Fuente_SHA256']==H)
    check('transforms',all(norm(np.array(o.scale)-1)<1e-6 and norm(o.rotation_euler[:])<1e-6 and norm(np.mean(o.bound_box,0))<1e-5 for o in O.values()))
    female=stats(Y,I,S)
    for id,w,t in zip(female,[1620,274,110,98,44,121,98,1.2,84.5,43,435,318,260,.84,95],[5,4,3,4,None,3,3,None,2,1,5,4,4,None,2]):
        a=female[id]
        check(id,abs(a-w)<=t if t else a>=w,a,w,t,'deg' if id=='subpubic_angle' else 'ratio' if id in ['pelvis_shoulder','sacrum_ratio'] else 'mm')
    check('angle_gain',female['subpubic_angle']-male['subpubic_angle']>=12,female['subpubic_angle']-male['subpubic_angle'],12)
    bad=total=flips=tris=0
    sym=0
    for n,(p,f) in X.items():
        q=Y[n][0]
        u,v=arr(O[n].data.edges,'vertices',2).T
        a=norm(p[u]-p[v])*S
        b=norm(q[u]-q[v])
        bad+=np.count_nonzero((b<.8*a)|(b>1.25*a))
        total+=len(u)
        dot=(normals(p,f)*normals(q,f)).sum(1)
        flips+=np.count_nonzero(dot<=0)
        tris+=len(f)
        if n.endswith('.l'):
            def asym(Z):
                l,r=[Z[k][0] for k in [n,n[:-1]+'r']]
                return norm(l.mean(0)*[-1,1,1]-r.mean(0))
            sym=max(sym,asym(Y)-asym(X))
    check('edge_stretch',bad/total<=.005,1-bad/total,.995)
    check('no_flips',flips/tris<=.0001,flips/tris,.0001)
    check('symmetry',sym<=.0005,sym*1000,.5,unit='mm')
    p=np.vstack([p for p,f in Y.values()])
    check('floor',abs(p[:,2].min())<=.002 and abs(p[:,0].min()+p[:,0].max())<=.002,p.min(0))
    c=contacts(Y)
    base=read(V/'baseline_male.json')['contacts']
    for key,(gap,count) in c.items():
        a,b=base[key]
        check('contacts',abs(gap-S*a)<=1,gap,S*a,1,'mm',key)
        check('overlaps',count<=1.25*b,count,1.25*b,note=key)
    return sig[0],dict(male=male,female=female)
