from common import *


def encode(path,root,parts,sex=None):
    # Packed GLB, all positions in root space.
    buf=bytearray()
    nodes=[dict(name=root,children=[])]
    doc=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],nodes=nodes,accessors=[],bufferViews=[],meshes=[],materials=[])
    def acc(x,idx=False):
        x=np.asarray(x,'<u2' if idx else '<f4')
        i=len(doc['accessors'])
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=x.nbytes))
        buf.extend(x.tobytes())
        buf.extend(bytes(-len(buf)%4))
        a=dict(bufferView=i,count=len(x),type='SCALAR' if idx else 'VEC'+str(x.shape[1]),componentType=5123 if idx else 5126)
        if not idx:
            a.update(min=x.min(0).tolist(),max=x.max(0).tolist())
        doc['accessors'].append(a)
        return i
    def add(name,parent,**kw):
        i=len(nodes)
        nodes[parent].setdefault('children',[]).append(i)
        nodes.append(dict(name=name,**kw))
        return i
    mats={}
    indices={None:0}
    centers={None:np.zeros(3)}
    if sex:
        for key,pivot in P.items():
            parent=pivot['parent']
            centers[key]=np.array(pivot['centerCm'][sex])/100
            indices[key]=add(key,indices[parent],translation=(centers[key]-centers[parent]).tolist())
    for name,parent,prims in parts:
        transform=dict(translation=(-centers[parent]).tolist()) if sex else {}
        add(name,indices[parent],mesh=len(doc['meshes']),**transform)
        ps=[]
        for m,p,f,n,c in prims:
            if m not in mats:
                mats[m]=len(mats)
                doc['materials'].append(dict(name=m,pbrMetallicRoughness=dict(baseColorFactor=[1]*4,metallicFactor=0,roughnessFactor=.8)))
            def yup(a):
                return a[:,[0,2,1]]*[1,1,-1]
            attrs=dict(POSITION=acc(yup(p)),NORMAL=acc(yup(n)))
            if c is not None:
                # The newly included interior surfaces darken the median.
                # Apply one linear exposure correction to both sexes.
                attrs['COLOR_0']=acc(np.minimum(c*np.float32(1.04),1))
            ps.append(dict(material=mats[m],attributes=attrs,indices=acc(f.flatten(),True)))
        doc['meshes'].append(dict(name=name+'_mesh',primitives=ps))
    doc['buffers']=[dict(byteLength=len(buf))]
    j=json.dumps(doc,separators=(',',':')).encode()
    j+=b' '*(-len(j)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(j)+len(buf),len(j),b'JSON')+j+struct.pack('<I4s',len(buf),b'BIN\0')+buf)


def decode(path):
    b=path.read_bytes()
    end=20+struct.unpack_from('<I',b,12)[0]
    d=json.loads(b[20:end])
    def a(i):
        q=d['accessors'][i]
        v=d['bufferViews'][q['bufferView']]
        x=np.frombuffer(b,'<u2' if q['componentType']==5123 else '<f4',v['byteLength']//(2 if q['componentType']==5123 else 4),end+8+v.get('byteOffset',0))
        return x.reshape(q['count'],-1)
    return d,{n['name']:[(a(p['attributes']['POSITION']),a(p['indices']).reshape(-1,3),a(p['attributes']['NORMAL']),a(p['attributes']['COLOR_0']) if 'COLOR_0' in p['attributes'] else None) for p in d['meshes'][n['mesh']]['primitives']] for n in d['nodes'] if 'mesh' in n}


def join(parts):
    P=[]
    F=[]
    k=0
    for p,f,*_ in parts:
        P.append(p)
        F.append(f.astype(int)+k)
        k+=len(p)
    return np.vstack(P),np.vstack(F)


def normals(p,f):
    a,b,c=p[f].transpose(1,0,2)
    return np.cross(b-a,c-a)


def unit(n):
    return n/np.maximum(norm(n)[:,None],1e-20)


def smooth(p,f):
    n=np.zeros_like(p)
    np.add.at(n,f.ravel(),np.repeat(unit(normals(p,f)),3,0))
    return unit(n)
