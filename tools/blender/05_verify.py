import os,sys
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(__file__))
from common import *
from accuracy import accuracy
from catalog import catalog
from master_checks import master
from binary import *
checks=[]
target='female_master'


def check(id,ok,value=None,expected=True,tol=None,unit='',note=''):
    row=dict(id=id,target=target,status='MANUAL' if ok is None else 'PASS' if ok else 'FAIL',measured=value if value is not None else (None if ok is None else bool(ok)),expected=expected,tolerance=tol,unit=unit,note=note)
    checks.append(row)
    if not ok:
        print(row,flush=True)
inv,metrics=master(check)
cat=read(C)
tri={}
top={}
for sex,height,tol in zip(sexes,[1.696,1.62],[.002,.005]):
    target=sex+'_ar'
    path=glb(sex)
    d,parts=decode(path)
    nodes=d['nodes']
    root='Skeleton_'+sex.title()+'_Root'
    parents={nodes[i]['name']:n['name'] for n in nodes for i in n.get('children',[])}
    check('glb_size',path.stat().st_size<3000000,path.stat().st_size,3000000,unit='bytes')
    check('glb_nodes',len(nodes)==50 and d['scenes']==[dict(nodes=[0])] and nodes[0]['name']==root and parents=={**{r:root for r in regions},**{g['id']:g['region'] for g in G}} and all(d['meshes'][n['mesh']]['name']==n['name']+'_mesh' for n in nodes if 'mesh' in n))
    check('glb_identity',all(not set(n)&{'scale','matrix','translation','rotation'} for n in nodes))
    ps=[p for m in d['meshes'] for p in m['primitives']]
    check('glb_attributes',all(set(p['attributes'])=={'POSITION','NORMAL','COLOR_0'} for p in ps))
    check('glb_materials',not d.get('images') and len(ps)==42 and sorted(m['name'] for m in d['materials'])==['Mat_Bone','Mat_Cartilage','Mat_Teeth'])
    check('glb_extensions',not d.get('extensionsRequired'))
    pos={g:join(v)[0] for g,v in parts.items()}
    check('glb_axes',pos['grp_thorax_sternum'][:,2].mean()>pos['grp_spine_thoracic'][:,2].mean() and all(p[:,0].mean()>0 for g,p in pos.items() if g.endswith('_L')))
    p=np.vstack(list(pos.values()))
    z=p[:,1]
    check('glb_bounds',abs(np.ptp(z)-height)<=tol and abs(z.min())<=.002 and abs(p[:,0].min()+p[:,0].max())<=.002 and all(np.allclose(a['min'],q.min(0)) and np.allclose(a['max'],q.max(0)) for a,q in zip([d['accessors'][u['attributes']['POSITION']] for u in ps],[u[0] for v in parts.values() for u in v])),[np.ptp(z),z.min()],height,tol,'m')
    items=[a for v in parts.values() for a in v]
    check('clean_mesh',all(np.isfinite(np.c_[p,n,c]).all() and len(np.unique(f))==len(p) and len(np.unique(np.sort(f,axis=1),axis=0))==len(f) and min(norm(normals(p,f)))>=2e-10 for p,f,n,c in items))
    lum=(1.055*np.vstack([c for p,f,n,c in items])**(1/2.4)-.055)@[.2126,.7152,.0722]
    low,med=np.percentile(lum,[1,50])
    check('color_range',low>=.30 and .68<=med<=.88,[low,med],[.3,.68,.88])
    top[sex]=[(len(p),f.tobytes()) for p,f,n,c in items]
    counts={k:sum(len(x[1]) for x in v) for k,v in parts.items()}
    by={r:sum(counts[g['id']] for g in G if g['region']==r) for r in regions}
    tri[sex]=sum(counts.values())
    tri.update(byGroup=counts,byRegion=by)
    check('triangles',42000<=tri[sex]<=48000,tri[sex],[42000,48000])
    limits=[10300,6300,5250,4450,3150,9450,3500,3050,3050]
    check('regions',all(a<=b for a,b in zip(by.values(),limits)),by,limits)
    check('cat_nodes',set(parts)=={g['nodeName'] for g in cat['groups']})
    dist=max(norm(pos[g['nodeName']]*100-g['anchorCm'][sex]).min() for g in cat['groups'])
    check('cat_anchors',dist<=.5,dist,.5,unit='cm')
    accuracy(sex,parts,check)
target='catalog'
check('same_topology',top['male']==top['female'])
rows=cat['sourceInventory']
groups=cat['groups']
check('cat_counts',[len(cat[k]) for k in ('skeletons','regions','groups','sourceInventory')]==[2,9,40,320])
check('cat_unique',len(set(g['groupId'] for g in groups))==40 and len(set(r['source'] for r in rows))==320)
check('cat_partition',sum(bool(x['groupId']) for x in rows)==291 and sum('exclusionReason' in x for x in rows)==29)
check('cat_verbatim',rows==inv)
check('cat_text',not C.read_bytes().startswith(b'\xef\xbb\xbf') and all(0<len(row[key][lang])<=limit for row in groups+cat['regions'] for key,limit in [('name',110),('description',110),('summary',110),('dimorphismNote',120)] if key in row for lang in ['en','es']))
check('catalog_schema',json.loads(json.dumps(catalog(inv,metrics),default=lambda x:x.tolist()))==cat)
target='scale_reference'
d,parts=decode(A/'scale_reference_170cm.glb')
check('scale_reference',[n['name'] for n in d['nodes']]==['ScaleRef_Root','ScaleRef_Cube_100cm','ScaleRef_Ruler_170cm'] and all(np.allclose([p.min(0),p.max(0)],bounds) for p,bounds in zip([v[0][0] for v in parts.values()],[[[-1.3,0,-.5],[-.3,1,.5]],[[-.02,0,-.01],[.02,1.7,.012]]])))
target='source'
before=read(V/'baseline_male.json')['sha256']
after=sha(B)
check('source_sha256',before==after==H,after,H)
target='visual'
manual=['skull_holes','inlet_shape','sciatic_notch']
for key,png in zip(manual,['compare_skull.png, ar_compare_front.png','compare_pelvis_inferior.png','compare_pelvis_anterior.png, compare_pelvis_inferior.png']):
    check(key,None,note=png)
outputs=[dict(path=p.relative_to(R).as_posix(),bytes=p.stat().st_size,sha256=sha(p)) for p in [M,*map(glb,sexes),A/'scale_reference_170cm.glb',C,V/'baseline_male.json',*sorted(V.glob('*.png'))]]
ok=all(r['status']!='FAIL' for r in checks)
dump(V/'verification_report.json',dict(schemaVersion='1.0',blenderVersion=bpy.app.version_string,sourceSha256=dict(before=before,after=after),overall='PASS' if ok else 'FAIL',manualReviewPending=manual,triangles=tri,checks=checks,outputs=outputs))
if not ok:
    raise RuntimeError('Verification failed')
print('PASS')

