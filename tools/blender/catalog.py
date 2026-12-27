import os,sys
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(__file__))
from common import *
from binary import *
doc=(R/'docs/architecture.md').read_text(encoding='utf8').split('### 5.3 ')[1].split('### 5.6')[0]
rows=[line.strip('| ').replace(chr(96),'').split(' | ') for line in doc.splitlines() if line.startswith('| ')]



def segment(g):
    p=g['pivot']
    if not p: return 'pelvis'
    if 'tmj' in p: return 'jaw'
    if p=='pivot_spine_C0_C1': return 'head'
    if re.match('pivot_(disc|spine)_C',p): return 'neck'
    if re.match('pivot_(disc|spine)_L',p): return 'lumbar'
    for pattern,name in [('clavicular','shoulder'),('shoulder','humerus'),('elbow|forearm','forearm'),
                         ('wrist|thumb|finger','hand'),('hip','thigh'),('patella|knee','leg'),
                         ('ankle|subtalar|toe','foot')]:
        if re.search(pattern,p): return name+'_'+p[-1]
    return 'thorax'


def reveal(key):
    if re.match('grp_skull_(ethmoid|vomer|lacrimal|concha|palatine)',key):
        return [g['id'] for g in G if re.match('grp_(skull_(frontal|nasal|maxilla|zygomatic)|teeth_upper)',g['id'])]
    if 'ossicles' in key: return ['grp_skull_temporal_'+key[-1]]
    if 'tmj_disc' in key: return ['grp_skull_zygomatic_'+key[-1]]
    return []


def box(p):
    lo,hi=p.min(0),p.max(0)
    return dict(center=(lo+hi)/2,size=np.maximum(hi-lo+.4,1.2))


def catalog(inv,metrics):
    regs=[]
    groups=[]
    skels=[]
    attr=[]
    for i,r in enumerate(regions,1):
        _,en,es,a,b=next(x for x in rows if x[0]==r)
        regs.append(dict(id=r,order=i,name=loc(en,es),summary=loc(a,b),sourceRegion=next(x['sourceRegionPath'].split('/')[0] for x in inv if x['sourceRegionPath'].startswith(r[7:9])),groupIds=[g['id'] for g in G if g['region']==r]))
    sets=[]
    joints,motions=expand_joints()
    owners={p:j for j in joints for p in j['pivotNodes']}
    for g in G:
        id=g['id']
        p=g['pivot']
        j=owners[p] if p else {}
        item=dict(groupId=id,nodeName=id,regionId=g['region'],alsoShownInRegionIds=g['also'],
                  laterality=g['side'],name=loc(g['en'],g['es']),description=loc(g['den'],g['des']),
                  sourceMeshes=[x['source'] for x in inv if x['groupId']==id],anchorCm={},collidersCm={},
                  setId=g['set'],access=g['access'],segmentId=segment(g),revealHides=reveal(id),
                  motionRole='moving' if p else 'fixed',pivotNode=p,jointId=j.get('jointId'),movementIds=j.get('movementIds',[]))
        if g.get('note'): item['dimorphismNote']=loc(*g['note'])
        if not p: item['fixedNote']=loc('Fixed here: this joint moves very little.','Fija en este modelo: esta uni?n se mueve muy poco.')
        groups.append(item)
    for sid in dict.fromkeys(g['set'] for g in G if g['set']):
        members=[g for g in groups if g['setId']==sid]
        id=sid.replace('set_','grp_',1)
        side=members[0]['laterality'] if id.endswith(('_L','_R')) else 'bilateral' if id.startswith('grp_joint') and members[0]['laterality']!='midline' else 'midline'
        key=re.sub('_[LR]$','_*',id)
        _,en,es,a,b=next(x for x in rows if x[0]==key and len(x)==5)
        if key!=id:
            en+=' · '+g['side'].title()
            suffix='as' if 'ribs' in id else 'a' if any(t in id for t in ['clavicle','scapula','hand','patella']) else 'os' if 'forearm' in id or 'tibia' in id else 'o'
            es+=' '+('izquierd' if id.endswith('_L') else 'derech')+suffix
        mids=list(dict.fromkeys(m for g in members for m in g['movementIds']))
        if sid.startswith('set_hand_'): mids.insert(0,'mov_hand_grip_'+sid[-1])
        item=dict(setId=sid,legacyGroupId=id,regionId=members[0]['regionId'],
                  alsoShownInRegionIds=sorted(set(r for g in members for r in g['alsoShownInRegionIds'])),
                  laterality=side,name=loc(en,es),description=loc(a,b),unitIds=[g['groupId'] for g in members],movementIds=mids)
        for row in rows:
            if row[0]==key and len(row)==3:
                item['dimorphismNote']=loc(*row[1:])
        sets.append(item)
    for sex in sexes:
        d,parts=decode(glb(sex))
        ys=[]
        for g in groups:
            p,f=join(parts[g['groupId']])
            p=p.astype(float)*100
            ys.extend(p[:,1])
            g['triangles']=len(f)
            subsets=[p]
            if g['groupId'].startswith(('grp_rib_','grp_shoulder_clavicle')):
                subsets=np.array_split(p[p[:,np.ptp(p,axis=0).argmax()].argsort()],4)
            g['collidersCm'][sex]=[box(q) for q in subsets]
            q=p
            mid=q.mean(0)
            mid[2]=q[:,2].max()
            g['anchorCm'][sex]=q[norm(q-mid).argmin()]
        skels.append(dict(sex=sex,rootNode=d['nodes'][0]['name'],glb=glb(sex).name,heightCm=np.ptp(ys),triangles=sum(g['triangles'] for g in groups),origin='source_model' if sex=='male' else 'morphological_adaptation',measurementsMm=metrics[sex]))
    urls=re.findall(r'https://[^`]+',doc)
    for i,(title,authors,license,changes) in enumerate([row for row in rows if row[0] in ['Z-Anatomy','BodyParts3D']]):
        attr.append(dict(title=title,authors=authors,url=urls[2*i],license=license,licenseUrl=urls[3+i],changes=changes))
    return dict(schemaVersion='2.0',sets=sets,pivots=list(P.values()),joints=joints,movements=motions,translationScale=J['translationScale'],units='cm',primaryLanguage='en',skeletons=skels,regions=regs,groups=groups,sourceInventory=inv,attributions=attr,adaptationNotes=loc(*re.findall('^> (.+)',doc,re.M)))
