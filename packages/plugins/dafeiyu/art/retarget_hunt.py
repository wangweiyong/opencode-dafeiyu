"""Build the five Spine 4.2 clips from the local c0000.HKX and anim_bake JSON.

Usage: python retarget_hunt.py PATH_TO_JX_WORK [--output PATH]
Requires numpy and scipy. The texture atlas and loose editor images are independent of this step.
"""
import argparse
from dataclasses import dataclass
import json
import math
from pathlib import Path
import struct

import numpy as np
from scipy.spatial.transform import Rotation
from secondary_motion import animate_cloth, bind_cloth


def chunks(data, start, end):
    while start + 8 <= end:
        size = struct.unpack_from(">I", data, start)[0] & 0x3fffffff
        if size < 8 or start + size > end:
            raise ValueError("Invalid Havok chunk length")
        yield data[start + 4:start + 8], (start + 8, start + size)
        start += size


def source_rig(path):
    raw = path.read_bytes()
    sections = dict(chunks(raw, 8, len(raw)))
    base = sections[b"DATA"][0]
    start, end = dict(chunks(raw, *sections[b"INDX"]))[b"ITEM"]
    items = list(struct.iter_unpack("<III", raw[start:end]))
    # c0000 also has an 18-bone ragdoll. Identify the animation arrays by layout and names.
    for i in range(len(items)-2):
        (_, parents_at, n), (_, names_at, nn), (_, rest_at, nr) = items[i:i+3]
        if n < 100 or n != nn or n != nr:
            continue
        names = []
        for j in range(n):
            item = struct.unpack_from("<I", raw, base+names_at+j*16)[0]
            if item >= len(items):
                break
            _, off, size = items[item]
            names.append(raw[base+off:base+off+size].rstrip(b"\0").decode("ascii", "replace"))
        if len(names) == n and {"Master", "Pelvis", "R_Weapon", "L_Foot"} <= set(names):
            parents = struct.unpack_from(f"<{n}h", raw, base+parents_at)
            if any(p >= j or p < -1 for j,p in enumerate(parents)):
                raise ValueError("Invalid source skeleton order")
            rest = np.frombuffer(raw, "<f4", n*12, base+rest_at).reshape(n,12)
            return names, parents, rest
    raise ValueError("The named c0000 animation skeleton was not found")


def source_motion(rig, bake):
    names, parents, rest = rig
    tracks = bake["track_to_bone"]
    frames = np.asarray(bake["frames"])
    positions, rotations = {}, {}
    # Batch across time, composing transforms once per source bone.
    local = np.broadcast_to(rest, (len(frames), *rest.shape)).copy()
    local[:,tracks,:3] = frames[:,:,:3]
    local[:,tracks,4:8] = frames[:,:,3:7]
    local[:,tracks,8:11] = frames[:,:,7:10]
    scales = {}
    for i,name in enumerate(names):
        p = parents[i]
        offset, rotation, scale = local[:,i,:3], Rotation.from_quat(local[:,i,4:8]), local[:,i,8:11]
        if p >= 0:
            parent = names[p]
            positions[name] = positions[parent] + rotations[parent].apply(offset*scales[parent])
            rotations[name] = rotations[parent]*rotation
            scales[name] = scales[parent]*scale
        else:
            positions[name], rotations[name], scales[name] = offset, rotation, scale
    return positions, rotations


def project(vector):
    # Y is up. A three-quarter camera separates the hands that overlap in a pure side view.
    return np.stack((-.86*vector[...,2]-.51*vector[...,0], vector[...,1]), axis=-1)


def angle(v):
    return np.degrees(np.arctan2(v[...,1], v[...,0]))


def wrap(v):
    return (v+180) % 360 - 180


HIP_HEIGHT = 35


@dataclass(frozen=True)
class LegArt:
    image: str
    hip_x: float
    size: tuple
    hip_uv: tuple
    knee_uv: tuple
    ankle_uv: tuple

    def from_hip(self, uv):
        return (np.asarray(uv)-self.hip_uv) * (self.size[0], -self.size[1])


# Landmarks on each painted stocking. The rear toe points left and the leading toe points right.
LEGS = {
    "near": LegArt("rear-leg", -4.5, (53,39.5), (.765,.09), (.42,.47), (.23,.75)),
    "far": LegArt("lead-leg", 17, (42,40), (.30,.105), (.58,.46), (.605,.755)),
}


def leg_mesh(art, indices):
    # Cross sections around the knee and shoe collar. All pixels below the collar follow only the foot.
    rows = []
    for v in [0,art.hip_uv[1],.29,art.knee_uv[1],.57,.65,.72,1]:
        upper = float(np.clip((art.knee_uv[1]-v)/(art.knee_uv[1]-art.hip_uv[1]),0,1))
        foot = float(np.clip((v-art.knee_uv[1])/(.72-art.knee_uv[1]),0,1))
        rows.append((v,(upper,1-upper-foot,foot)))
    pivots = [np.zeros(2), art.from_hip(art.knee_uv), art.from_hip(art.ankle_uv)]
    uvs, vertices, triangles = [], [], []
    # Put perimeter vertices first in winding order so the hull is also editable in Spine.
    for u, sequence in [(0,rows),(1,reversed(rows))]:
        for v, weights in sequence:
            uvs.extend([u,v])
            point = art.from_hip((u,v))
            vertices.append(sum(w > 0 for w in weights))
            for index, pivot, weight in zip(indices,pivots,weights):
                if weight:
                    x,y = point-pivot
                    vertices.extend([index,round(x,5),round(y,5),weight])
    count = len(rows)*2
    for i in range(len(rows)-1):
        right = count-1-i
        triangles.extend([i,i+1,right-1, i,right-1,right])
    return dict(type="mesh",path=art.image,width=art.size[0],height=art.size[1],
                uvs=uvs,triangles=triangles,vertices=vertices,hull=count)


def setup(image_dir):
    bones = []
    def bone(name, parent=None, x=0, y=0, length=0):
        bones.append(dict(name=name, **({"parent":parent} if parent else {}), x=x, y=y, length=length))
    bone("root")
    bone("hips","root",0,HIP_HEIGHT)
    bone("chest","hips",0,4)
    bone("head","chest",2,43)
    bone("hair","head",-4,31)
    for side,shoulder in [("far",13),("near",-13)]:
        art = LEGS[side]
        knee = art.from_hip(art.knee_uv)
        shin = art.from_hip(art.ankle_uv)-knee
        bone(side+"-thigh","hips",art.hip_x,0,round(math.hypot(*knee),3))
        bone(side+"-shin",side+"-thigh",*knee,round(math.hypot(*shin),3))
        bone(side+"-foot",side+"-shin",*shin)
        bone(side+"-arm","chest",shoulder,30,19)
        bone(side+"-forearm",side+"-arm",0,-19,21)
        bone(side+"-hand",side+"-forearm",0,-21)
    bone("weapon","near-hand",0,0,80)
    slots, attachments = [], {}
    def slot(name, bone, image, width, height, x=0, y=0, color=None, hidden=False, rotation=0):
        item = dict(name=name,bone=bone)
        if not hidden:
            item["attachment"] = image
        if color:
            item["color"] = color
        slots.append(item)
        with (image_dir/(image+".png")).open("rb") as texture:
            texture.seek(16)
            w,h = struct.unpack(">II",texture.read(8))
        natural_height = width*h/w
        attachments[name] = {image:dict(type="region",path=image,width=width,height=round(natural_height,4),
                                       scaleY=round(height/natural_height,6),rotation=rotation,x=x,y=y)}
    slot("hair","hair","hair",104,94,-33,-22)
    for side in ["far","near"]:
        art = LEGS[side]
        joints = [side+"-"+joint for joint in ("thigh","shin","foot")]
        indices = [next(i for i,b in enumerate(bones) if b["name"]==name) for name in joints]
        slots.append(dict(name=art.image,bone=joints[0],attachment=art.image))
        attachments[art.image] = {art.image:leg_mesh(art,indices)}
    slot("far-arm","far-arm","sleeve",23,24,0,-8,"d5d9edff")
    slot("far-glove","far-forearm","glove",15,29,0,-10,"d5d9edff")
    slot("dress","chest","dress",77,66,0,11.5)
    slot("head","head","head",98,95,-7,40)
    slot("wake","weapon","wake",73,33,56,8,hidden=True)
    slot("near-arm","near-arm","sleeve",24,25,0,-8)
    slot("saber","weapon","saber",90,31,33,1)
    with (image_dir/"plush.png").open("rb") as texture:
        texture.seek(16)
        w,h = struct.unpack(">II",texture.read(8))
    attachments["saber"]["plush"] = dict(type="region",path="plush",width=56,height=round(56*h/w,4),x=11,y=3)
    slot("near-glove","near-forearm","glove",15,29,0,-10)
    return {"skeleton":{"spine":"4.2.00","fps":30,"images":"./images/","x":-130,"y":-10,"width":300,"height":225},
            "bones":bones, "slots":slots, "skins":[{"name":"default","attachments":attachments}], "animations":{}}


# X/Y hip offset, chest tilt, upper/forearm direction from down, blade direction from right,
# jump height. These are authored chibi poses, blended with the source tracks.
POSES = {
    "guard": (0,0,-2, 13,74,20, 0), "low": (-4,-9,5, -30,43,10, 0),
    "draw": (-7,-8,12, -50,164,135, 0), "high": (-3,-3,7, -25,172,112, 0),
    "cross": (8,-6,-10, 66,132,57, 0), "cut": (14,-11,-16, 69,80,-34, 0),
    "thrust": (16,-13,-21, 84,96,5, 0), "coil": (-9,-13,13, -51,37,-29, 0),
    "parry": (-2,-6,7, 25,157,73, 0), "backhand": (10,-8,-14, 74,121,54, 0),
    "riposte": (9,-4,-9, 75,113,19, 0),
    "air": (1,-2,8, -37,157,147, 24), "fall": (9,-2,-13, 56,130,61, 12),
}
CLIPS = {
    "a002_000000": ("蓄潮斩", [(0,"guard"),(24,"low"),(43,"draw"),(49,"high"),(54,"cross"),(59,"cut"),(69,"cut"),(90,"guard")],(53,61)),
    "a002_000030": ("架刀反切", [(0,"guard"),(10,"parry"),(21,"parry"),(29,"coil"),(34,"backhand"),(39,"riposte"),(60,"guard")],(34,40)),
    "a002_000100": ("伏身突刺", [(0,"guard"),(12,"low"),(24,"coil"),(31,"thrust"),(39,"thrust"),(60,"guard")],None),
    "a002_004000": ("跃潮下劈", [(0,"guard"),(12,"coil"),(26,"air"),(34,"air"),(40,"fall"),(46,"cut"),(54,"low"),(72,"guard")],(39,47)),
    "a002_019000": ("反手快斩", [(0,"guard"),(2,"coil"),(4,"low"),(7,"backhand"),(9,"cross"),(12,"parry"),(16,"guard")],(6,10)),
}

# Frames for lifting, planting, releasing and returning the leading foot, then stride in rig units.
STEPS = {
    "a002_000000": (43,54,69,86,9), "a002_000030": (25,34,42,57,7),
    "a002_000100": (21,30,40,57,12), "a002_004000": (15,43,54,69,10),
    "a002_019000": (2,7,10,15,5),
}


def step_at(clip, j):
    start, land, release, end, stride = STEPS[clip]
    if j <= start or j >= end:
        return 0, 0
    if land <= j <= release:
        return stride, 0
    progress = (j-start)/(land-start) if j < land else (end-j)/(end-release)
    return stride*(.5-.5*math.cos(math.pi*progress)), min(5,stride*.45)*math.sin(math.pi*progress)**2


def pose_legs(clip, j, t, hip, lift, knee_bends, feet, world, timelines):
    advance, clearance = step_at(clip,j)
    for side,art in LEGS.items():
        lead = side=="far"
        thigh, shin, foot = (side+"-"+joint for joint in ("thigh","shin","foot"))
        rest_knee = art.from_hip(art.knee_uv)
        rest_ankle = art.from_hip(art.ankle_uv)
        hip_joint = hip + (art.hip_x,0)
        airborne = lift/24
        ankle = np.array([art.hip_x,HIP_HEIGHT])+rest_ankle
        ankle += ((advance-5*airborne) if lead else 13*airborne,
                  lift*(1.14 if lead else 1.34)+(clearance if lead else 0))
        ankle += np.clip(feet[side][j]*16,-2,2)*airborne
        # Short chibi legs follow the painted silhouette. Retain the source knee flex without folding the sock.
        phase = rest_knee[1]/rest_ankle[1]
        knee = rest_knee + phase*(ankle-hip_joint-rest_ankle)
        compression = np.clip(HIP_HEIGHT+lift-hip[1],0,10)
        knee[0] += (1 if lead else -1)*min(3,compression*.17+max(0,knee_bends[side][j]-.12)*5)
        calf = ankle-hip_joint-knee
        world[thigh] = float(np.clip(wrap(angle(knee)-angle(rest_knee))*.28,-6,6))
        world[shin] = float(np.clip(wrap(angle(calf)-angle(rest_ankle-rest_knee))*.28,-7,7))
        world[foot] = (3 if lead else 4)*airborne + (clearance*.6 if lead else 0)
        for name,parent,offset,rest in [(shin,thigh,knee,rest_knee),(foot,shin,calf,rest_ankle-rest_knee)]:
            a = math.radians(-world[parent])
            dx = math.cos(a)*offset[0]-math.sin(a)*offset[1]-rest[0]
            dy = math.sin(a)*offset[0]+math.cos(a)*offset[1]-rest[1]
            timelines.setdefault(name,{}).setdefault("translate",[]).append(dict(time=t,x=round(dx,4),y=round(dy,4)))


def pose_at(keys, i):
    for (a, fst),(b, snd) in zip(keys, keys[1:]):
        if i <= b:
            t = (i-a)/(b-a)
            t = t*t*(3-2*t)
            return np.array(POSES[fst])*(1-t) + np.array(POSES[snd])*t
    return POSES[keys[-1][1]]


def retarget(skeleton, rig, bake, clip):
    pos, rot = source_motion(rig,bake)
    parents = {b["name"]:b.get("parent") for b in skeleton["bones"]}
    n, fps = bake["frame_count"], 1/bake["frame_duration"]
    _,keys,trail = CLIPS[clip]
    if keys[-1][0] != n-1:
        raise ValueError(f"Unexpected frame count for {clip}")
    pairs = {"chest":("Pelvis","Neck"),"head":("Neck","Head")}
    for side,src in [("near","R_"),("far","L_")]:
        pairs[side+"-arm"] = (src+"UpperArm",src+"Forearm")
        pairs[side+"-forearm"] = (src+"Forearm",src+"Hand")
    angles = {k:angle(project(pos[b]-pos[a])) for k,(a,b) in pairs.items()}
    axes = [project(rot["R_Weapon"].apply(np.asarray(axis))) for axis in np.eye(3)]
    angles["weapon"] = angle(max(axes,key=lambda axis: np.linalg.norm(axis[0])))
    deltas = {k:np.clip(wrap(v-v[0]),-70,70) for k,v in angles.items()}
    pelvis = project(pos["Pelvis"]-pos["Pelvis"][0])
    feet = {side:project(pos[src+"Foot"]-pos[src+"Foot"][0]) for side,src in [("near","R_"),("far","L_")]}
    knee_bends = {}
    for side,src in [("near","R_"),("far","L_")]:
        leg = project(pos[src+"Foot"]-pos[src+"Thigh"])
        knee = project(pos[src+"Calf"]-pos[src+"Thigh"])
        knee_bends[side] = (leg[:,0]*knee[:,1]-leg[:,1]*knee[:,0])/np.maximum(.001,np.linalg.norm(leg,axis=1))
    timelines = {}
    for i in range(n+1):
        j = min(i,n-1)
        t = round(i/fps,6)
        x,y,chest,arm,fore,weapon,lift = pose_at(keys,j)
        x = .69*x+np.clip(pelvis[j,0]*16,-2,2)
        hip_height = HIP_HEIGHT+.45*y+np.clip(pelvis[j,1]*12,-2,2)
        timeline = timelines.setdefault("hips",{"translate":[]})
        timeline["translate"].append(dict(time=t,x=round(x,4),y=round(hip_height+lift-HIP_HEIGHT,4)))
        torso = chest + .5*deltas["chest"][j]
        arms = {}
        for side in ["near","far"]:
            lead = side=="near"
            for key,authored in [("arm",arm if lead else 11-arm*.43),("forearm",fore if lead else 77+(fore-70)*.34)]:
                label = side+"-"+key
                setup_bias = np.clip(wrap(angles[label][0]+90-authored),-22,22)*.18
                arms[label] = authored + setup_bias + .8*deltas[label][j]
        head = torso*.43 + .38*deltas["head"][j]
        world = {"root":0,"hips":0,"chest":torso,"head":head,**arms,
                 "weapon":weapon+.72*deltas["weapon"][j]}
        pose_legs(clip,j,t,np.array([x,hip_height+lift]),lift,knee_bends,feet,world,timelines)
        for side in LEGS:
            world[side+"-hand"] = world[side+"-forearm"]
        for name,v in world.items():
            if name in ["root","hips"]:
                continue
            value = v-world[parents[name]]
            timeline = timelines.setdefault(name,{}).setdefault("rotate",[])
            if timeline:
                value = timeline[-1]["value"]+wrap(value-timeline[-1]["value"])
            timeline.append(dict(time=t,value=round(value,3)))
    anim = {"bones":timelines}
    if trail:
        anim["slots"] = {"wake":{"attachment":[{"time":round(trail[0]/fps,6),"name":"wake"},
                                                {"time":round(trail[1]/fps,6),"name":None}]}}
    return anim


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source",type=Path)
    here = Path(__file__).resolve().parent
    assets = here if (here/"images").is_dir() else here.parent/"assets"/"hunt-rig"
    parser.add_argument("--output",type=Path,default=assets/"dafeiyu.json")
    args = parser.parse_args()
    rig = source_rig(args.source/"extract_chrbnd"/"c0000.HKX")
    skeleton = setup(assets/"images")
    bind_cloth(skeleton)
    # Keep hand-authored locomotion and item actions when refreshing the five retargeted attacks.
    source_clips = json.loads((assets/"dafeiyu.json").read_text(encoding="utf-8"))["animations"]
    skeleton["animations"].update({name:clip for name,clip in source_clips.items() if name not in CLIPS})
    for clip in CLIPS:
        bake = json.loads((args.source/"out"/f"bake_{clip}.json").read_text(encoding="utf-8"))
        skeleton["animations"][clip] = retarget(skeleton,rig,bake,clip)
    for name, animation in skeleton["animations"].items():
        animate_cloth(animation, loop=name in ("ready","run"))
    args.output.write_text(json.dumps(skeleton,ensure_ascii=False,separators=(",",":"),allow_nan=False),encoding="utf-8")
