import os,sys
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(__file__))
from common import *
X=get('male')
I=marks(X)


def ramp(a):
    a=np.clip(a,0,1)
    return a*a*(3-2*a)


def deform(n,p,arch):
    q=p.copy()
    x,y,z=p.T
    a=abs(x)
    s=np.sign(x)
    if n.startswith('Hip bone'):
        # Blend acetabular translation with iliac flare and sacroiliac transition
        wing=ramp((z-.875)/.075)
        dx=4.9+4*wing
        dx=np.where(a<.072,dx+(6.3-dx)*ramp((.072-a)/.018),dx)
        si=ramp((y-.025)/.030)*ramp((.087-a)/.036)*ramp((z-.855)/.045)
        dx=dx*(1-si)+si*a*32
        pub=ramp((.024-y)/.018)*ramp((.060-a)/.024)
        dx=dx*ramp(a/.034)*(1-pub)+pub*(4.5*ramp((a-.004)/.007)+arch*ramp((a-.006)/.023))
        q[:,0]+=s*dx*.001
        q[:,2]+=.004*ramp((.88-z)/.052)*ramp((y-.014)/.032)
    elif n=='Sacrum':
        q[:,0]*=1+.032*ramp((a-.025)/.025)
        w=ramp((.931-z)/.072)
        # Keep the thin mid-sacral facets locally affine.
        w+=(.5-19*(z-.895)-w)*ramp((.922-z)/.010)*ramp((z-.868)/.010)
        q[:,2]+=.005*w
        q[:,1]-=.005*w
    elif n in ['Coccyx','Sacrococcygeal symphysis']:
        q+=[0,-.005,.005]
    elif n.startswith('Acetabular'):
        q[:,0]+=.0049*s
    elif ' rib.' in n:
        q[:,0]*=1-.04*ramp((a-.03)/.060)
    elif n.startswith('Clavicle'):
        q[:,0]-=s*.0071*ramp((a-.032)/.095)
    elif n.startswith(('Scapula','Glenoid','Articular disc of acromio')) or 'hand' in n or n.split('.')[0] in 'Capitate bone|Hamate bone|Lunate bone|Pisiform bone|Scaphoid bone|Trapezium bone|Trapezoid bone|Triquetrum bone'.split('|') or 'metacarpal' in n:
        q[:,0]-=.0071*s
    elif n.split('.')[0] in ['Femur','Tibia','Fibula','Radius','Ulna','Humerus']:
        t=(z-z.min())/np.ptp(z)
        axis=np.outer(1-t,p[t<.09,:2].mean(0))+np.outer(t,p[t>.91,:2].mean(0))
        q[:,:2]-=(p[:,:2]-axis)*(.02+.02*ramp(np.minimum(t,1-t)*4))[:,None]
        if n.startswith('Femur'):
            center=np.c_[s*.083612,np.full(len(p),.005),np.full(len(p),.8513)]
            w=ramp((t-.78)/.11)*ramp((.131-a)/.026)
            q-=w[:,None]*(q-center-(p-center)*.963)
            q[:,0]+=.0049*s*np.clip((t-.10)/.79,0,1)
        elif n.startswith(('Radius','Ulna','Humerus')):
            q[:,0]-=s*.0071
    elif n=='Mandible' or n.startswith(('Temporal','Articular disc of temporo')):
        q[:,0]-=.00185*s*ramp((a-.028)/.017)*(1-ramp((z-1.57)/.015))
        if n=='Mandible':
            q[:,1]-=.0016*ramp((1.54-z)/.030)*ramp((y+.05)/.03)
        if n.startswith('Temporal'):
            q[:,2]+=.0015*ramp((1.56-z)/.02)*ramp(y/.02)
    elif n=='Frontal bone':
        q[:,1]+=.002*np.exp(-((z-1.604)/.012)**2)*ramp((-.065-y)/.02)
    return q*S
Y={n:(deform(n,p,9),f) for n,(p,f) in X.items()}


def score(a):
    n='Hip bone.l'
    p,f=X[n]
    angle,w=subpubic(deform(n,p,a)[f],S,[0,.005*S,0])
    return abs(angle-98)+max(0,.045-w)*1000
best=min(np.arange(0,6,.5),key=score)
for n in ['Hip bone.l','Hip bone.r']:
    Y[n]=(deform(n,X[n][0],best),X[n][1])
# At nearly collinear source triangles, use a common local translation
# after scaling. Recheck adjacent triangles at saved float precision.
for n,(p,f) in X.items():
    q=Y[n][0]
    def normal(v):
        a,b,c=v[f].transpose(1,0,2)
        return np.cross(b-a,c-a)
    center=(q.min(0)+q.max(0))/2
    for iteration in range(8):
        rounded=(q-center).astype('f').astype(float)+center
        bad=(normal(p)*normal(rounded)).sum(1)<=0
        if not bad.any():
            break
        for ids in f[bad]:
            q[ids]=p[ids]*S+(q[ids]-p[ids]*S).mean(0)


def report(Y):
    m=stats(Y,I,S)
    c=contacts(Y)
    print('arch',best,json.dumps(m))
    for n,(a,b) in read(V/'baseline_male.json')['contacts'].items():
        u,v=c[n]
        if abs(u-a*S)>1 or v>b*1.25:
            print('FAIL',n,u,v,a,b)
    return m
if '--test' in sys.argv:
    report(Y)
else:
    O=load()
    for n,(p,f) in Y.items():
        o=O[n]
        mid=(p.min(0)+p.max(0))/2
        o.location=mid
        o.data.vertices.foreach_set('co',np.ascontiguousarray(p-mid,'f').ravel())
        o.data.update()
    bpy.context.view_layer.update()
    Y=data(O)
    m=report(Y)
    cache('female',Y)
    dump(T/'female.json',m)
    note='Female morphological adaptation derived from Z-Anatomy / BodyParts3D'
    scene=bpy.context.scene
    scene['Adaptación']=note
    scene['Estatura_m']=m['stature']/1000
    scene['Fuente_SHA256']=H
    scene['Licencia']='CC BY-SA 4.0'
    txt=bpy.data.texts['LEEME · Guía y licencia']
    txt.from_string(txt.as_string()+'\n\n'+note+' · CC BY-SA 4.0\n')
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(M),copy=True,compress=True,relative_remap=False)

