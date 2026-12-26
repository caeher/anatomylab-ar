import os,sys
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(__file__))
from common import *
from binary import *
doc=(R/'docs/architecture.md').read_text(encoding='utf8').split('### 5.3 ')[1].split('### 5.6')[0]
rows=[line.strip('| ').replace(chr(96),'').split(' | ') for line in doc.splitlines() if line.startswith('| ')]


def loc(en,es):
    return dict(en=en,es=es)


def box(p):
    lo,hi=p.min(0),p.max(0)
    return dict(center=(lo+hi)/2,size=np.maximum(hi-lo,6))


def catalog(inv,metrics):
    regs=[]
    groups=[]
    skels=[]
    attr=[]
    for i,r in enumerate(regions,1):
        _,en,es,a,b=next(x for x in rows if x[0]==r)
        regs.append(dict(id=r,order=i,name=loc(en,es),summary=loc(a,b),sourceRegion=next(x['sourceRegionPath'].split('/')[0] for x in inv if x['sourceRegionPath'].startswith(r[7:9])),groupIds=[g['id'] for g in G if g['region']==r]))
    for g in G:
        id=g['id']
        key=re.sub('_[LR]$','_*',id)
        _,en,es,a,b=next(x for x in rows if x[0]==key and len(x)==5)
        if key!=id:
            en+=' · '+g['side'].title()
            suffix='as' if 'ribs' in id else 'a' if any(t in id for t in ['clavicle','scapula','hand','patella']) else 'os' if 'forearm' in id or 'tibia' in id else 'o'
            es+=' '+('izquierd' if id.endswith('_L') else 'derech')+suffix
        item=dict(groupId=id,nodeName=id,regionId=g['region'],alsoShownInRegionIds=g.get('also',[]),laterality=g['side'],name=loc(en,es),description=loc(a,b),sourceMeshes=[x['source'] for x in inv if x['groupId']==id],anchorCm={},collidersCm={})
        for row in rows:
            if row[0]==key and len(row)==3:
                item['dimorphismNote']=loc(*row[1:])
        groups.append(item)
    for sex in sexes:
        d,parts=decode(glb(sex))
        ys=[]
        for g in groups:
            p,f=join(parts[g['groupId']])
            p=p.astype(float)*100
            ys.extend(p[:,1])
            g['triangles']=len(f)
            subsets=[p[p[:,0]>0],p[p[:,0]<=0]] if g['laterality']=='bilateral' else [p]
            g['collidersCm'][sex]=[box(q) for q in subsets]
            q=subsets[0]
            mid=q.mean(0)
            mid[2]=q[:,2].max()
            g['anchorCm'][sex]=q[norm(q-mid).argmin()]
        skels.append(dict(sex=sex,rootNode=d['nodes'][0]['name'],glb=glb(sex).name,heightCm=np.ptp(ys),triangles=sum(g['triangles'] for g in groups),origin='source_model' if sex=='male' else 'morphological_adaptation',measurementsMm=metrics[sex]))
    urls=re.findall(r'https://[^`]+',doc)
    for i,(title,authors,license,changes) in enumerate([row for row in rows if row[0] in ['Z-Anatomy','BodyParts3D']]):
        attr.append(dict(title=title,authors=authors,url=urls[2*i],license=license,licenseUrl=urls[3+i],changes=changes))
    return dict(schemaVersion='1.0',units='cm',primaryLanguage='en',skeletons=skels,regions=regs,groups=groups,sourceInventory=inv,attributions=attr,adaptationNotes=loc(*re.findall('^> (.+)',doc,re.M)))
