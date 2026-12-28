import os,sys
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(__file__))
from common import *
O=load()
inv=inventory(O)
dump(T/'inventory.json',inv)
X=data(O)
cache('male',X)
p=np.vstack([p for p,f in X.values()])
d=dict(sha256=sha(B),meshes=len(X),assigned=sum(bool(r['groupId']) for r in inv),triangles=sum(len(f) for p,f in X.values()),bounds=[p.min(0),p.max(0)],measurements=stats(X,marks(X),1),contacts=contacts(X))
print(d)
assert d['triangles']==4178770 and d['assigned']==314
dump(V/'baseline_male.json',d)
