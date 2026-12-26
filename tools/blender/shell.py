import numpy as np


def surface(p):
    # Blur the visible voxel shell, then extract its level set with surface nets.
    origin=p.min(0)-.012
    cells=np.rint((p-origin)*1000).astype(int)
    grid=np.zeros(cells.max(0)+12,'f')
    grid[tuple(cells.T)]=1
    for _ in range(6):
        for axis in range(3):
            grid=(2*grid+np.roll(grid,1,axis)+np.roll(grid,-1,axis))*.25
    mask=grid>.107
    faces=[]
    for i in range(3):
        a,b,c=np.roll(np.eye(3,dtype=int),-i,axis=0)
        r=np.argwhere(mask!=np.roll(mask,-1,i))
        q=np.stack([r,r-b,r-b-c,r-c],1)
        flip=~mask[tuple(r.T)]
        q[flip]=q[flip,::-1]
        faces.append(np.ravel_multi_index(q.transpose(2,0,1),grid.shape))
    ids,f=np.unique(np.vstack(faces).flatten(),return_inverse=True)
    v=np.array(np.unravel_index(ids,grid.shape)).T.astype(float)+.5
    f=f.reshape(-1,4)
    u=f.ravel()
    w=np.roll(f,1,1).ravel()
    for _ in range(5):
        v=(v+np.stack([np.bincount(u,x[w])/np.bincount(u) for x in v.T],1))*.5
    return v*.001+origin,f[:,[0,1,2,2,3,0]].reshape(-1,3)
