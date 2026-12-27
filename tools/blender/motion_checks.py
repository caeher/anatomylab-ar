from kinematics import *
from functools import lru_cache


def neighbors(p):
    # Articulating surfaces, proximal first. Use source meshes for closed surfaces.
    s=p[-1]
    name=p[6:-2]
    pairs={'shoulder':('shoulder_scapula','arm_humerus'),'elbow':('arm_humerus','arm_ulna'),
           'forearm':('arm_ulna','arm_radius'),'wrist':('arm_radius','hand_scaphoid'),
           'hip':('pelvis_hip','leg_femur'),'knee':('leg_femur','leg_tibia'),
           'patella':('leg_femur','leg_patella'),'ankle':('leg_tibia','foot_talus'),
           'subtalar':('foot_talus','foot_calcaneus'),'thumb_cmc':('hand_trapezium','hand_mc1'),
           'sternoclavicular':('thorax_manubrium','shoulder_clavicle'),
           'acromioclavicular':('shoulder_clavicle','shoulder_scapula')}
    if name in pairs:
        a,b=pairs[name]
        yield 'grp_'+a+('' if a.startswith('thorax') else '_'+s),'grp_'+b+'_'+s
    elif p=='pivot_tmj':
        for side in 'LR': yield 'grp_skull_temporal_'+side,'grp_skull_mandible_bone'
    elif p.startswith('pivot_spine_'):
        a,b=p.split('_')[2:]
        yield 'grp_spine_'+b if b!='S1' else 'grp_pelvis_sacrum_bone','grp_spine_'+a if a!='C0' else 'grp_skull_occipital'
    elif name.startswith('rib_'):
        yield 'grp_spine_T'+str(int(name[-2:])),'grp_'+name+'_'+s
    elif name.startswith(('thumb','finger','toe')):
        foot=name.startswith('toe')
        k='1' if name.startswith('thumb') else name.split('_')[1]
        prefix='grp_foot_' if foot else 'grp_hand_'
        digit='d'+k+'_'
        a,b={'mcp':('mc'+k,digit+'proximal'),'mtp':('mt'+k,digit+'proximal'),
             'pip':(digit+'proximal',digit+'middle'),'dip':(digit+'middle',digit+'distal'),
             'ip':(digit+'proximal',digit+'distal')}[name.split('_')[-1]]
        yield prefix+a+'_'+s,prefix+b+'_'+s


def parity(t,x,direction):
    count=0
    while count<128:
        hit=t.ray_cast(x,direction)[0]
        if hit is None: break
        x=np.array(hit)+direction*.0001
        count+=1
    return count%2


def inside(t,x):
    # A single grazing ray can cross an edge twice.
    d=np.array([.795,.376,.476])
    a=parity(t,x,d)
    b=parity(t,x,-d)
    return a if a==b else parity(t,x,np.roll(d,1))


def motion_checks(cat,sex,pos,check):
    X=get(sex)
    groups={g['groupId']:g for g in cat['groups']}
    parent={k:g['pivotNode'] for k,g in groups.items()}
    @lru_cache(None)
    def surface(g):
        p,f=X[groups[g]['sourceMeshes'][0]]
        p=p[:,[0,2,1]]*[100,100,-100]
        return p,tree(p,f),p.min(0),p.max(0)

    def contact(a,b,world):
        depth,gap=0,math.inf
        for src,dst in [(a,b),(b,a)]:
            p=surface(src)[0]
            _,t,lo,hi=surface(dst)
            r,v=world[parent[dst]]
            q=(transform(p,world[parent[src]])-v)@r
            # Broad phase, then ray parity at vertices inside the other AABB.
            margin=.8 if 'leg_femur' in a else 0
            candidates=q[((q>=lo-margin)&(q<=hi+margin)).all(1)]
            # Stratified vertex probes on dense master surfaces.
            if len(candidates)>768:
                candidates=candidates[np.linspace(0,len(candidates)-1,768,dtype=int)]
            for x in candidates:
                d=t.find_nearest(x)[3]
                gap=min(gap,d)
                if d>depth and (lo<=x).all() and (x<=hi).all() and inside(t,x):
                    depth=d
        return depth*10,0 if depth else gap*10

    rest=pose(cat,sex,{})
    base={}
    movements={m['movementId']:m for m in cat['movements']}
    for key,m in movements.items():
        drivers=[m]+[movements[c['movementId']] for c in m['companions']]
        pivots={d['pivotNode'] for driver in drivers for d in driver['drives']}
        pairs={pair for p in pivots for pair in neighbors(p)}
        deepest=spread=0
        floor=math.inf
        worst=''
        samples=[m['min'],m['min']/2,m['max']/2,m['max'],0]
        if not m['min']: samples.extend([m['max']/4,3*m['max']/4])
        if 'knee' in key: samples.append(20)
        for value in sorted(set(samples)):
            world=pose(cat,sex,{key:value})
            floor=min(floor,min(transform(q*100,world[parent[g]])[:,1].min() for g,q in pos.items()))
            if not value and all('hold' not in c for c in m['companions']): continue
            for a,b in sorted(pairs):
                if (a,b) not in base: base[a,b]=contact(a,b,rest)
                old,dist=base[a,b]
                now,gap=contact(a,b,world)
                if now-old>deepest: deepest,worst=now-old,a+' / '+b
                if 'leg_femur' in a: spread=max(spread,gap-dist)
        limit=6 if 'shoulder' in key else 3
        check('mov_clearance',deepest<=limit,deepest,limit,unit='mm',note=key+' '+worst)
        check('mov_floor',floor>=-1,floor,-1,unit='cm',note=key)
        if spread or 'knee' in key: check('mov_gaps',spread<=3,spread,3,unit='mm',note=key)

        # Compare with the same companion holds to isolate the intended direction.
        before=pose(cat,sex,{key:0})
        after=pose(cat,sex,{key:m['max']/2})
        side=key[-1] if key.endswith(('_L','_R')) else ''
        stem=key[4:-2] if side else key[4:]
        hand='hand_d3_distal'
        foot='foot_d1_distal'
        probes={
            'tmj_open':('skull_mandible_bone','-y'),'tmj_protrude':('skull_mandible_bone','z'),
            'ribcage_breathing':('thorax_manubrium','y'),
            'shoulder_flexion':(hand,'z'),'shoulder_abduction':(hand,'x'),'shoulder_rotation':(hand,'x'),
            'elbow_flexion':(hand,'z'),'forearm_pronation':('hand_d1_distal','-x'),
            'wrist_flexion':(hand,'z'),'wrist_deviation':(hand,'x'),
            'thumb_flexion':('hand_d1_distal','-x'),'thumb_abduction':('hand_d1_distal','z'),
            'hip_flexion':(foot,'z'),'hip_abduction':(foot,'x'),'hip_rotation':(foot,'x'),
            'knee_flexion':(foot,'-z'),'ankle_dorsiflexion':(foot,'y'),
            'subtalar_inversion':(foot,'-x'),'toes_flexion':(foot,'-y'),'hand_grip':(hand,'y')}
        if stem.startswith('finger'): probe,axis='hand_d'+stem[7]+'_distal','y'
        elif stem.startswith(('trunk','cervical')):
            probe,axis='skull_frontal','z' if stem.endswith('flexion') else 'x'
        else: probe,axis=probes[stem]
        g='grp_'+probe+('_'+side if side else '')
        pt=pos[g].mean(0)*100
        delta=transform(pt,after[parent[g]])-transform(pt,before[parent[g]])
        signed=delta['xyz'.index(axis[-1])]*(-1 if '-' in axis else 1)*(-1 if side=='R' and 'x' in axis else 1)
        check('mov_direction',signed>0,signed,'>0',unit='cm',note=key+' '+g)
    world=pose(cat,sex,{'mov_ribcage_breathing':100})
    for i in range(1,8):
        for side in 'LR':
            g=f'grp_costal_cartilage_{i:02}_{side}'
            p=surface(g)[0]
            sternum=[surface('grp_thorax_'+k)[1] for k in ['manubrium','sternum_body','xiphoid']]
            pt=min(p,key=lambda x:min(t.find_nearest(x)[3] for t in sternum))
            gap=norm(transform(pt,world[parent[g]])-transform(pt,world['pivot_sternum']))*10
            check('mov_gaps',gap<=4,gap,4,unit='mm',note=g+' / sternum')

def fit_checks(cat,sex,check):
    X=get(sex)
    names={g['groupId']:g['sourceMeshes'][0] for g in cat['groups']}
    def points(g):
        return X[names[g]][0][:,[0,2,1]]*[100,100,-100]
    male=get('male') if sex=='female' else X
    def fit_sphere(g,h):
        p=male[names[g]][0]
        t=tree(*male[names[h]])
        dist=np.array([t.find_nearest(x)[3] for x in p])
        mask=dist<=dist.min()+.0025
        q=p[mask]
        center=np.linalg.lstsq(np.c_[2*q,np.ones(len(q))],(q*q).sum(1),rcond=None)[0][:3]
        if sex=='female':
            # Least-squares similarity on corresponding articular vertices.
            y=X[names[g]][0][mask]
            a=q-q.mean(0)
            u,s,v=np.linalg.svd(a.T@(y-y.mean(0)))
            center=y.mean(0)+(center-q.mean(0))@u@v*(s.sum()/(a*a).sum())
        return center[[0,2,1]]*[100,100,-100]
    for k,p in P.items():
        c=np.array(p['centerCm'][sex])
        if k.startswith('pivot_disc_'):
            measured=points(k.replace('pivot_','grp_')).mean(0)
        elif k.startswith(('pivot_hip_','pivot_shoulder_')):
            a,b=next(neighbors(k))
            measured=fit_sphere(b,a)
            check('pivot_inside',norm(measured-c)<=.2,norm(measured-c),.2,unit='cm',note=k)
        elif k=='pivot_sternum':
            measured=np.mean([points('grp_joint_sc_disc_'+s).mean(0) for s in 'LR'],0)
        elif k.startswith('pivot_tmj') or k=='pivot_spine_C1_C2':
            q=points('grp_skull_mandible_bone' if 'tmj' in k else 'grp_spine_C2')
            measured=q[q[:,1]>=q[:,1].max()-(1 if sex=='male' else S)].mean(0)
        elif k.startswith('pivot_forearm_'):
            q=points('grp_arm_radius_'+k[-1])
            measured=q[q[:,1]>=q[:,1].max()-(1 if sex=='male' else S)].mean(0)
        elif 'clavicular' in k:
            measured=points('grp_joint_'+('sc' if 'sterno' in k else 'ac')+'_disc_'+k[-1]).mean(0)
        else: continue
        check('pivot_position',norm(measured-c)<=.3,norm(measured-c),.3,unit='cm',note=k+' master fit')
    for name,parent,fit,*_ in J['pivots']:
        if not fit.startswith(('sphere','cylinder')): continue
        for side in ('LR' if '{S}' in name else ['']):
            k=name.format(S=side)
            a,b=next(neighbors(k))
            bone=b if fit in ('sphere_head','sphere_occipital_condyles','cylinder_talar_dome') else a
            if 'wrist' in k: bone='grp_hand_capitate_'+side
            q=points(bone)
            c=np.array(P[k]['centerCm'][sex])
            outside=max((q.min(0)-c).max(),(c-q.max(0)).max(),0)
            check('pivot_inside',outside<=1,outside,1,unit='cm',note=k+' '+bone)
