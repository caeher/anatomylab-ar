import numpy as np, math

def section(T, axis, c):
    """Puntos donde las aristas cruzan el plano axis = c."""
    d = T[:, :, axis] - c
    out = []
    for i, j in ((0, 1), (1, 2), (2, 0)):
        z = d[:, i] * d[:, j] < 0
        a, b = T[z, i], T[z, j]
        w = (d[z, i] / (d[z, i] - d[z, j]))[:, None]
        out.append(a + w * (b - a))
    return np.concatenate(out)

def subpubic(T, k, hc):
    front = T[(T[:, :, 1] < hc[1] + .025 * k).all(1)]
    prof = []
    for z in np.arange(front[:, :, 2].min() + .001 * k, front[:, :, 2].max(), .0005 * k):
        s = section(front, 2, z)
        if len(s): prof.append((z, s[:, 0].min()))
    prof = np.array(prof)
    z_inf = prof[prof[:, 1] <= .005 * k][0, 0]          # borde inferior de la sínfisis
    w = prof[(prof[:, 0] <= z_inf - .004 * k) & (prof[:, 0] >= z_inf - .024 * k)]
    angle = 2 * math.degrees(math.atan(-np.polyfit(w[:, 0], w[:, 1], 1)[0]))
    arch_width_20 = 2 * np.interp(z_inf - .020 * k, prof[:, 0], prof[:, 1])
    return angle, arch_width_20

def cavity_width(T, k, hc):
    s = section(T, 1, hc[1] + .015 * k)
    s = s[(s[:, 2] > hc[2] - .005 * k) & (s[:, 2] < hc[2] + .080 * k)]
    return 2 * s[:, 0].min()
