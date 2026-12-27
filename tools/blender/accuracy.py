from reduce_ar import *


def accuracy(sex,parts,check):
    X=get(sex)
    all_dist=[]
    for i,g in enumerate(G):
        gid=g['id']
        p,f=join(parts[gid])
        p=p[:,[0,2,1]]*[1,-1,1]
        a,b=join([X[n] for n in sources(X,g)])
        t=tree(a,b)
        d=np.array([t.find_nearest(x)[3] for x in p])*1000
        lim=1.5 if 'skull' in gid or g['region'][7:9] in ('05','08','09') else 1
        peak=1 if any(x in gid for x in ('ossicles','lacrimal','concha')) else 4 if 'skull' in gid else 2.5
        check('deviation_p95',np.percentile(d,95)<=lim,np.percentile(d,95),lim,unit='mm',note=gid)
        check('deviation_max',d.max()<=peak,d.max(),peak,unit='mm',note=gid)
        lo=tree(p,f)
        rev=np.fromiter((lo.find_nearest(x)[3] for x in a),float)*1000
        all_dist.append(rev)
    d=np.concatenate(all_dist)
    # Test visibility against the entire included master, with 64 distributed directions.
    from visibility import visible
    exterior_d=d[visible(*join([X[n] for g in G for n in sources(X,g)]))]
    val=np.percentile(exterior_d,95)
    check('coverage',val<=1.5,val,1.5,unit='mm',note=str(len(exterior_d))+' exterior vertices')
