"""Formes par champ de distance (numpy seul, sans Blender) pour chevaliers.py.

Une « Forme » est une suite d'opérations (ajouter, creuser, relief) rangées avec leur sphère englobante :
on ne calcule en chaque point que les volumes proches. Repère : une case = 1, z vers le haut, la pièce regarde vers +y,
sa main droite est du côté +x.
"""
import math
from contextlib import contextmanager
import numpy as np


def rot(x=0, y=0, z=0):
    """Rotation en degrés : autour de x, puis y, puis z."""
    a, b, c = (math.radians(v) for v in (x, y, z))
    X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return Z @ Y @ X


def lisse(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fondre(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def polygone(X, Y, pts):
    """Distance signée (négative dedans) à un polygone fermé."""
    d = np.full(X.shape, 1e9, np.float32); dedans = np.zeros(X.shape, bool)
    for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
        ex, ey = bx - ax, by - ay
        wx, wy = X - ax, Y - ay
        t = np.clip((wx * ex + wy * ey) / max(ex * ex + ey * ey, 1e-12), 0, 1)
        d = np.minimum(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
        a, b, c = Y >= ay, Y < by, ex * wy > ey * wx
        dedans ^= (a & b & c) | (~a & ~b & ~c)
    return np.where(dedans, -1, 1) * np.sqrt(d)


def octo(x, y):
    """« Rayon » octogonal (jusqu'au milieu des faces) ; une face regarde vers +y."""
    s = math.sqrt(.5); x, y = np.abs(x), np.abs(y)
    return np.maximum(np.maximum(x, y), (x + y) * s)


class Forme:
    def __init__(self):
        self.ops, self.R, self.t, self.s = [], np.eye(3), np.zeros(3), 1.0

    @contextmanager
    def repere(self, t=(0, 0, 0), R=None, s=1.0):
        """Repère local : tourné de R, agrandi de s, posé en t."""
        avant = self.R, self.t, self.s
        self.t = self.t + self.R @ np.array(t, float) * self.s
        if R is not None:
            self.R = self.R @ R
        self.s = self.s * s
        yield
        self.R, self.t, self.s = avant

    def op(self, sorte, f, c, r, k):
        R, t, s = self.R.astype(np.float32), self.t.astype(np.float32), self.s
        c = self.t + self.R @ np.array(c, float) * s
        self.ops.append((sorte, lambda P: f((P - t) @ R / s) * s, c, r * s, k * s))

    # --- volumes ; k : fondu avec ce qui précède ; creuse=True : enlever de la matière
    def _pose(self, f, c, r, k, creuse):
        self.op("-" if creuse else "+", f, c, r, k)

    def cap(self, a, b, ra, rb=None, k=.012, creuse=False):
        rb = ra if rb is None else rb
        a, b = np.array(a, np.float32), np.array(b, np.float32)
        d = b - a; dd = max(float(d @ d), 1e-9)

        def f(P):
            t = np.clip(((P - a) @ d) / dd, 0, 1)
            return np.linalg.norm(P - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)
        self._pose(f, (a + b) / 2, math.sqrt(dd) / 2 + max(ra, rb), k, creuse)

    def fil(self, pts, k=.012):
        """Chaîne de capsules (x, y, z, rayon)."""
        for p, q in zip(pts, pts[1:]):
            self.cap(p[:3], q[:3], p[3], q[3], k)

    def ell(self, c, r, R=None, k=.012, creuse=False):
        c, r = np.array(c, np.float32), np.array(r, np.float32)
        M = None if R is None else R.astype(np.float32)

        def f(P):
            Q = P - c
            if M is not None:
                Q = Q @ M
            k0, k1 = np.linalg.norm(Q / r, axis=1), np.linalg.norm(Q / (r * r), axis=1)
            return np.where(k0 < 1e-3, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-6))
        self._pose(f, c, float(r.max()), k, creuse)

    def boite(self, c, d, r=.004, R=None, k=.002, creuse=False):
        """Boîte de demi-côtés d, arêtes arrondies r."""
        c, h = np.array(c, np.float32), np.array(d, np.float32) - r
        M = None if R is None else R.astype(np.float32)

        def f(P):
            Q = P - c
            if M is not None:
                Q = Q @ M
            q = np.abs(Q) - h
            return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
        self._pose(f, c, float(np.linalg.norm(d)), k, creuse)

    def tore(self, c, R0, r, R=None, k=.004, ey=1.0):
        c = np.array(c, np.float32); M = None if R is None else R.astype(np.float32)

        def f(P):
            Q = P - c
            if M is not None:
                Q = Q @ M
            return np.hypot(np.hypot(Q[:, 0], Q[:, 1] / ey) - R0, Q[:, 2]) - r
        self._pose(f, c, R0 + r, k, False)

    def tour(self, profil, c=(0, 0), ey=1.0, octogone=False, plis=None, k=.004, creuse=False):
        """Volume tourné : profil [(rayon, z)…] du bas vers le haut ; plis(angle, z) s'ajoute au rayon."""
        pts = [(-1.0, profil[0][1])] + list(profil) + [(-1.0, profil[-1][1])]
        rm, z0, z1 = max(p[0] for p in profil), profil[0][1], profil[-1][1]

        def f(P):
            x, y, z = P[:, 0] - c[0], (P[:, 1] - c[1]) / ey, P[:, 2]
            rho = octo(x, y) if octogone else np.hypot(x, y)
            if plis:
                rho = rho - plis(np.arctan2(x, y), z)
            return polygone(rho, z, pts) * (min(ey, 1) if ey != 1 else 1) * (.8 if plis else 1)
        self._pose(f, (c[0], c[1], (z0 + z1) / 2), math.hypot(rm * (1.09 if octogone else 1) + (.03 if plis else 0), (z1 - z0) / 2), k, creuse)

    def voile(self, profil, ouverture, ep=.008, ey=1.0, plis=None, k=.003, c=(0, 0)):
        """Tissu (cape, voile) : une nappe derrière le personnage. ouverture(z) : demi-angle ouvert devant, en radians."""
        zs, rs = [p[1] for p in profil], [p[0] for p in profil]

        def f(P):
            x, y, z = P[:, 0] - c[0], (P[:, 1] - c[1]) / ey, P[:, 2]
            a, rho = np.arctan2(x, y), np.hypot(x, y)
            r = np.interp(z, zs, rs).astype(np.float32)
            if plis:
                r = r + plis(a, z)
            d = np.abs(rho - r) - ep
            d = np.maximum(d, (ouverture(z) - np.abs(a)) * rho)
            return np.maximum(d, np.maximum(zs[0] - z, z - zs[-1])) * .75
        self._pose(f, (c[0], c[1], (zs[0] + zs[-1]) / 2), math.hypot(max(rs) + .04, (zs[-1] - zs[0]) / 2), k, False)

    def ecu(self, l, h, ep=.010, courbe=1.2, orne=None, k=.002, pts=None):
        """Bouclier dans le plan x-z, face vers -y (le dos du porteur) ; orne(u, v, bord) : relief ajouté à la face."""
        pts = pts or [(0, -h), (.42 * l, -.62 * h), (.80 * l, -.12 * h), (.98 * l, .40 * h), (l, .86 * h), (.5 * l, .93 * h), (0, h),
                      (-.5 * l, .93 * h), (-l, .86 * h), (-.98 * l, .40 * h), (-.80 * l, -.12 * h), (-.42 * l, -.62 * h)]

        def f(P):
            u, v = P[:, 0], P[:, 2]; w = P[:, 1] - courbe * u * u
            bord = polygone(u, v, pts)
            e = ep + (orne(u, v, bord) * (w < 0) if orne else 0)
            return np.maximum(bord, np.abs(w) - e) * .9
        self._pose(f, (0, courbe * l * l / 2, 0), math.hypot(l, h) + .03, k, False)

    def relief(self, f, c, r):
        """Détail gravé : f(P) est ajouté à la distance (positif = creux)."""
        c0 = np.array(c, np.float32)
        self.op("~", lambda P: f(P) * lisse(r, .88 * r, np.linalg.norm(P - c0, axis=1)), c, r, 0)

    # --- calcul
    def valeur(self, P, marge=.15, maille=.09):
        """Distance signée en chaque point (plafonnée à marge)."""
        P = P.astype(np.float32); out = np.empty(len(P), np.float32)
        cle = np.floor(P / maille).astype(np.int64) + 512
        cle = (cle[:, 0] << 20) | (cle[:, 1] << 10) | cle[:, 2]
        ordre = np.argsort(cle, kind="stable"); coupes = np.flatnonzero(np.diff(cle[ordre])) + 1
        C = np.array([o[2] for o in self.ops]); Ray = np.array([o[3] for o in self.ops])
        for g in np.split(ordre, coupes):
            Q = P[g]; mn, mx = Q.min(0), Q.max(0); c = (mn + mx) / 2; R = np.linalg.norm(mx - c)
            d = np.full(len(g), 9., np.float32)
            for i in np.flatnonzero(np.linalg.norm(C - c, axis=1) - Ray - R < marge):
                sorte, f, _, _, k = self.ops[i]
                v = f(Q)
                if sorte == "+":
                    d = fondre(d, v, k)
                elif sorte == "-":
                    d = -fondre(-d, v, k)
                else:
                    d = d + v
            out[g] = np.minimum(d, marge)
        return out


def mailler(forme, mini, maxi, pas):
    """Surface champ = 0 (« surface nets »), en ne calculant que les blocs proches de la surface."""
    mini = np.array(mini, float); N = 12
    nb = [int(math.ceil((maxi[i] - mini[i]) / pas / N)) for i in range(3)]
    D = np.full([b * N + 1 for b in nb], 1., np.float32)
    B = np.stack(np.meshgrid(*[np.arange(b) for b in nb], indexing="ij"), -1).reshape(-1, 3)
    dc = forme.valeur(mini + (B + .5) * N * pas, marge=.3, maille=.2)
    demi = N * pas * .87
    loc = np.stack(np.meshgrid(*[np.arange(N + 1)] * 3, indexing="ij"), -1).reshape(-1, 3)
    for b, d in zip(B, dc):
        s = tuple(slice(i * N, i * N + N + 1) for i in b)
        if d < -(demi * 1.8 + .02):
            D[s] = np.minimum(D[s], -1.)
    pres = B[np.abs(dc) <= demi * 1.8 + .02]
    for lot in np.array_split(pres, max(1, len(pres) // 200)):
        I = (lot[:, None] * N + loc[None]).reshape(-1, 3)
        D[I[:, 0], I[:, 1], I[:, 2]] = forme.valeur(mini + I * pas)
    n = np.array(D.shape) - 1
    somme, compte = np.zeros((*n, 3), np.float32), np.zeros(n, np.float32)
    vue = lambda c: D[c[0]:c[0] + n[0], c[1]:c[1] + n[1], c[2]:c[2] + n[2]]
    for c in [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]:
        for ax in range(3):
            if c[ax]:
                continue
            e = list(c); e[ax] = 1
            a, b = vue(c), vue(e); coupe = (a < 0) != (b < 0)
            t = np.where(coupe, a / np.where(coupe, a - b, 1), 0)
            for i in range(3):
                somme[..., i] += coupe * (c[i] + (t if i == ax else 0))
            compte += coupe
    plein = compte > 0
    num = np.full(n, -1, np.int64); num[plein] = np.arange(plein.sum())
    V = mini + (np.argwhere(plein) + somme[plein] / compte[plein][:, None]) * pas
    F = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3
        s = [slice(1, n[i]) for i in range(3)]; s[ax] = slice(0, n[ax])
        s2 = list(s); s2[ax] = slice(1, n[ax] + 1)
        a, b = D[tuple(s)] < 0, D[tuple(s2)] < 0
        for sens in (0, 1):
            I = np.argwhere(a & ~b if sens == 0 else b & ~a) + np.array([0 if i == ax else 1 for i in range(3)])
            du, dv = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[v]
            q = [num[tuple((I - x).T)] for x in (du + dv, dv, 0 * du, du)]
            F.append(np.stack(q if sens == 0 else q[::-1], 1))
    return V, np.concatenate(F)


_G = np.random.default_rng(7).random((32, 32, 32)).astype(np.float32)


def bruit(P, freq):
    """Bruit lisse dans l'espace, entre 0 et 1."""
    Q = P * freq; i = np.floor(Q).astype(int); f = Q - i; f = f * f * (3 - 2 * f); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                r = r + _G[(i[:, 0] + a) % 32, (i[:, 1] + b) % 32, (i[:, 2] + c) % 32] * \
                    (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
    return r
