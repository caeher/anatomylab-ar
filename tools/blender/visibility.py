"""Batch visibility queries using the Embree 4 library shipped with Blender."""
import ctypes as ct
from reduce_ar import *


def visible(p,f):
    lib=ct.CDLL(str(Path(bpy.app.binary_path).parent/'blender.shared/embree4.dll'))
    P=ct.c_void_p
    def call(name,*args,ptr=False):
        fn=getattr(lib,'rtc'+name)
        fn.restype=P if ptr else None
        result=fn(*args)
        if ptr:
            assert result
            return P(result)
    device=call('NewDevice',None,ptr=True)
    scene=call('NewScene',device,ptr=True)
    geo=call('NewGeometry',device,0,ptr=True)
    for typ,fmt,x in [(1,0x9003,np.ascontiguousarray(p,'f')),(0,0x5003,np.ascontiguousarray(f,'I'))]:
        dest=call('SetNewGeometryBuffer',geo,typ,0,fmt,ct.c_size_t(12),ct.c_size_t(len(x)),ptr=True)
        ct.memmove(dest,x.ctypes.data,x.nbytes)
    call('CommitGeometry',geo)
    call('AttachGeometry',scene,geo)
    call('ReleaseGeometry',geo)
    call('CommitScene',scene)
    assert lib.rtcGetDeviceError(device)==0
    mask=np.zeros(len(p),bool)
    dirs=sphere(64)[np.random.default_rng(seed).permutation(64)]
    valid=np.full(32,-1,'i')
    vm=P((valid.ctypes.data+63)//64*64)
    occlude=lib.rtcOccluded16
    occlude.argtypes=[P,P,P,P]
    occlude.restype=None
    for v in dirs:
        idx=np.flatnonzero(~mask)
        if not len(idx):
            break
        k=(len(idx)+15)//16
        mem=np.zeros(192*k+16,'f')
        offset=(-mem.ctypes.data%64)//4
        batch=mem[offset:offset+192*k].reshape(k,12,16)
        batch[:,:3,:]=np.pad(p[idx],((0,16*k-len(idx)),(0,0))).reshape(k,16,3).transpose(0,2,1)
        batch[:,3]=1e-5
        batch[:,4:7]=v[:,None]
        batch[:,8]=10
        batch[:,9].view('i')[:]=-1
        addr=batch.ctypes.data
        for start in range(addr,addr+batch.nbytes,768):
            occlude(vm,scene,start,None)
        mask[idx]=batch[:,8].ravel()[:len(idx)]>0
    call('ReleaseScene',scene)
    call('ReleaseDevice',device)
    return mask
