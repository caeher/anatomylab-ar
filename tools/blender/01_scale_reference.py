import os,sys
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(__file__))
from common import *
from binary import *


def box(x,y,z,w,d,h):
    p=np.array([[x+i*w/2,y+j*d/2,z+k*h] for k in (0,1) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]])
    f=[]
    for a,b,c,e in [(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]:
        f.extend([[a,b,c],[a,c,e]])
    return p[np.array(f)].reshape(-1,3),np.arange(36).reshape(-1,3)


def part(name,boxes):
    p,f=join(boxes)
    return 'ScaleRef_'+name,None,[('Reference',p,f,smooth(p,f),None)]
path=A/'scale_reference_170cm.glb'
encode(path,'ScaleRef_Root',[part('Cube_100cm',[box(-.8,0,0,1,1,1)]),part('Ruler_170cm',[box(0,0,0,.04,.02,1.7)]+[box(0,-.011,min(i*.1-.001,1.698),.036 if i%5==0 else .023,.002,.002) for i in range(1,18)])])
for n,x in decode(path)[1].items():
    print(n,x[0][0].min(0),x[0][0].max(0))
