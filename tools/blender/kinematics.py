# Forward kinematics in root space, Y up, centimetres.
from common import *


def rotation(axis,degrees):
    x,y,z=np.array(axis)/norm(axis)
    k=np.array([[0,-z,y],[z,0,-x],[-y,x,0]])
    a=math.radians(degrees)
    return np.eye(3)+math.sin(a)*k+(1-math.cos(a))*(k@k)


def pose(cat,sex,values):
    local={}
    active=values.copy()
    def sample(m):
        v=np.clip(active[m['movementId']],m['min'],m['max'])
        end='Min' if v<0 else 'Max'
        return v,end,v/m[end.lower()] if v else 0
    for m in cat['movements']:
        if m['movementId'] not in values: continue
        v,end,factor=sample(m)
        for c in m['companions']:
            active.setdefault(c['movementId'],c['hold'] if 'hold' in c else factor*c['at'+end])
    for m in cat['movements']:
        if m['movementId'] not in active: continue
        v,end,factor=sample(m)
        for d in m['drives']:
            p=d['pivotNode']
            r,t=local.get(p,(np.eye(3),np.zeros(3)))
            if 'curve' in d:
                knots=np.array([[x,a,*q] for x,a,q in d['curve']]).T
                angle,*delta=[np.interp(v,knots[0],y) for y in knots[1:]]
            else:
                angle=factor*d.get('at'+end,0)
                delta=factor*np.array(d.get('translateAt'+end,[0]*3))
            local[p]=(r@rotation(d.get('axis',[1,0,0]),angle),t+cat['translationScale'][sex]*np.array(delta))
    world={None:(np.eye(3),np.zeros(3))}
    for pivot in cat['pivots']:
        p=pivot['node']
        a,b=world[pivot['parent']]
        r,t=local.get(p,(np.eye(3),np.zeros(3)))
        c=np.array(pivot['centerCm'][sex])
        if p.startswith('pivot_shoulder_'):
            r=a.T@world['pivot_sternum'][0]@r
        world[p]=(a@r,b+a@(c+t-r@c))
    return world


def transform(points,frame):
    r,t=frame
    return points@r.T+t
