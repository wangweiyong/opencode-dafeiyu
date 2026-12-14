"""Weighted hair and skirt for Dafeiyu, baked into ordinary Spine 4.2 timelines."""
import math

import numpy as np


PARTS = [
    ("hair-tip", "hair", -35, -25),
    ("skirt-back", "chest", -20, 10),
    ("skirt-mid", "chest", 0, 10),
    ("skirt-front", "chest", 20, 10),
]


def bind_cloth(rig):
    bones = rig["bones"]
    ids = {b["name"]: i for i, b in enumerate(bones)}
    if "hair-tip" in ids:
        return
    for name, parent, x, y in PARTS:
        ids[name] = len(bones)
        bones.append(dict(name=name, parent=parent, x=x, y=y))
    attachments = rig["skins"][0]["attachments"]
    for name in ("hair", "dress"):
        hair = name == "hair"
        piece = attachments[name][name]
        width, height = piece["width"], piece["height"] * piece.get("scaleY", 1)
        # The perimeter must come first for Spine's editable mesh hull.
        rows = [0, .22, .48, .73, 1] if hair else [0, .46, .60, .76, 1]
        cols = [0, .25, .5, .75, 1]
        grid = [(i,j) for i in range(5) for j in range(5)]
        order = ([(0,j) for j in range(5)] + [(i,4) for i in range(1,5)] +
                 [(4,j) for j in range(3,-1,-1)] + [(i,0) for i in range(3,0,-1)])
        hull = len(order)
        order += [p for p in grid if p not in order]
        triangles, vertices, uvs = [], [], []
        for i,j in grid:
            if i < 4 and j < 4:
                a,b,c,d = [order.index(p) for p in [(i,j),(i,j+1),(i+1,j+1),(i+1,j)]]
                triangles.extend([a,b,c,a,c,d])
        for i,j in order:
            u, v = cols[i], rows[j]
            uvs.extend([u,v])
            x = piece["x"] + width * (u - .5)
            y = piece["y"] + height * (.5 - v)
            if hair:
                # Anchor at the scalp. Blend by distance along the flow toward the curls.
                t = .52 * (1-u) + .48 * v
                free = min(1., max(0., (t - .16)/.27))
                end = min(1., max(0., (t - .42)/.34))
                weights = [("head",x-4,y+31,1-free), ("hair",x,y,free*(1-end)),
                           ("hair-tip",x+35,y+25,free*end)]
            else:
                # The upper dress and sash stay rigidly attached to the torso.
                free = [0,0,.32,.80,1][j]
                weights = [("chest",x,y,1-free), ("skirt-back",x+20,y-10,free*max(0,1-2*u)),
                           ("skirt-mid",x,y-10,free*(1-abs(2*u-1))),
                           ("skirt-front",x-20,y-10,free*max(0,2*u-1))]
            weights = [(bone,lx,ly,w) for bone,lx,ly,w in weights if w > 1e-7]
            vertices.append(len(weights))
            for bone,lx,ly,w in weights:
                vertices.extend([ids[bone], round(lx,5), round(ly,5), round(w,6)])
        attachments[name][name] = dict(type="mesh", path=name, width=width, height=piece["height"],
                                       uvs=uvs, triangles=triangles, vertices=vertices, hull=hull)


# Art space is Y-up. The painted figure is about 150 units tall.
GRAVITY = 9.81 * 85


def pendulum(pivot, parent, rest, stiffness, friction, limit, wind, dt, loop):
    """Solve a moving-pivot rod in world space, then return its local bend and world tip."""
    length = math.hypot(*rest)
    base = parent + math.atan2(rest[1],rest[0])
    n = len(parent)
    prev = np.roll(pivot,1,axis=0)
    nxt = np.roll(pivot,-1,axis=0)
    acceleration = (prev - 2*pivot + nxt)/(dt*dt)
    if not loop:
        acceleration[0] = acceleration[-1] = 0
    # A pose cut or near-edge-on joint can put the anchor metres away within a frame.
    # Limit only the inertial impulse; gravity still acts during a stationary pose.
    forces = wind - 1.5*GRAVITY*np.tanh(acceleration/(1.5*GRAVITY))
    forces[:,1] -= GRAVITY
    # Distribute a one-frame impulse over the neighbouring samples.
    pad = np.pad(forces,((1,1),(0,0)),mode="wrap" if loop else "edge")
    forces = .25*(pad[:-2]+2*forces+pad[2:])
    fx,fy = (forces/length).T.tolist()
    angles = base.tolist()
    limit = math.radians(limit)
    bend = np.empty(n)
    angle, speed = angles[0], 0.
    def advance(start, change, ax, ay, period):
        nonlocal angle, speed
        # Fixed-size substeps and semi-implicit Euler keep different source rates comparable.
        steps = max(1,math.ceil(period*120))
        step = period/steps
        angular_speed = change/period
        for j in range(steps):
            anchor = start + change*(j+1)/steps
            torque = math.cos(angle)*ay - math.sin(angle)*ax
            torque += stiffness*(anchor-angle) - friction*(speed-.77*angular_speed)
            speed += torque * step
            angle += speed * step
            delta = angle-anchor
            if abs(delta) > limit:
                angle = anchor+math.copysign(limit,delta)
                if (speed-angular_speed)*delta > 0:
                    speed = angular_speed
    # Settle under gravity before the first key, and warm up genuinely cyclic clips.
    advance(angles[0],0,fx[0],fy[0],1.15)
    if loop:
        for _ in range(2):
            for i in range(n):
                j = (i+1)%n
                advance(angles[i],angles[j]-angles[i],fx[i],fy[i],dt)
    bend[0] = angle-angles[0]
    for i in range(1,n):
        advance(angles[i-1],angles[i]-angles[i-1],fx[i-1],fy[i-1],dt)
        bend[i] = angle-angles[i]
    # Smooth local limit contacts while preserving the original sampling times.
    pad = np.pad(bend,(1,1),mode="wrap" if loop else "edge")
    bend = .25*(pad[:-2]+2*bend+pad[2:])
    tip = pivot + length*np.column_stack((np.cos(base+bend),np.sin(base+bend)))
    return bend, tip


def rotate(angle,x,y):
    c,s = np.cos(angle),np.sin(angle)
    return np.column_stack((x*c-y*s,x*s+y*c))


def animate_cloth(animation, loop=False, shoulders=None):
    bones = animation["bones"]
    times = [key["time"] for key in bones["hips"]["translate"]]
    n = len(times)-1
    dt = times[-1]/n
    def values(bone, kind="rotate", key="value"):
        frames = bones[bone][kind]
        return np.interp(times[:-1], [f["time"] for f in frames], [f.get(key,0) for f in frames])

    def velocity(v):
        return np.diff(v, prepend=v[-1] if loop else v[0])/dt

    def write(bone, kind, **fields):
        rows = [dict(zip(fields, row),time=t) for row,t in zip(np.round(np.column_stack(list(fields.values())),4).tolist(),times)]
        rows.append(dict(rows[0 if loop else -1], time=times[-1]))
        bones.setdefault(bone,{})[kind] = rows

    x, y = (values("hips","translate",key) for key in ("x","y"))
    chest = np.unwrap(np.radians(values("chest")))
    head = np.unwrap(chest+np.radians(values("head")))
    pelvis = np.column_stack((x,y))
    # Reconstruct anchor positions from the same local offsets as the Spine rig.
    scalp = pelvis + rotate(chest,2,43) + rotate(head,-4,31)
    if shoulders is None:
        turn = np.zeros(n)
    else:
        yaw = np.unwrap(np.arctan2(shoulders[:,2], shoulders[:,0]))
        turn = np.tanh(velocity(yaw)/10)
    legs = values("near-shin","translate","x")-values("far-shin","translate","x")
    stride = np.tanh(velocity(legs)/185)
    wind = rotate(head,-450*np.abs(turn)-140*stride,310*turn)
    mid, joint = pendulum(scalp,head,(-35,-25),89,13,32,wind,dt,loop)
    tip, _ = pendulum(joint,head+mid,(-36,-19),58,11.5,36,wind,dt,loop)
    write("hair","rotate", value=np.degrees(mid))
    # Hair-tip is connected to the first rod. Discard legacy floating translation keys.
    bones["hair-tip"] = {}
    write("hair-tip","rotate", value=np.degrees(tip))

    hem = []
    for i in range(3):
        side = i-1
        waist = pelvis+rotate(chest,18*side,10)
        rest = (15*side,-23 if side else -30)
        outward = side*(730*turn**2+400*np.abs(stride))
        air = rotate(chest,outward+380*turn+220*stride,120*abs(turn))
        _, end = pendulum(waist,chest,rest,70+i*8,13,42,air,dt,loop)
        local = rotate(-chest,*(end-waist).T)
        hem.append(local - rest)
    # Couple the panels across adjacent seams. Limit compression near the belt.
    for i,(bone,_,_,_) in enumerate(PARTS[1:]):
        offset = .65*hem[i] + .35*hem[1]
        if i==1:
            offset = .55*hem[1] + .225*(hem[0]+hem[2])
        write(bone,"translate",x=16*np.tanh(offset[:,0]/16),y=9*np.tanh(offset[:,1]/9))
