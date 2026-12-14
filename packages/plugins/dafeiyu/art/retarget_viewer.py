"""Transfer the original Havok local transforms to Dafeiyu's Spine 4.2 rig."""

import argparse
import fnmatch
import json
import shutil
import tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

from retarget_hunt import angle, source_motion, source_rig, wrap
from secondary_motion import animate_cloth, bind_cloth


SIDES = {"near": "R_", "far": "L_"}
RIG = Path(__file__).resolve().parent.parent / "assets/hunt-rig/dafeiyu.json"
LEG_UNITS = 40.0
# One orthographic camera for the entire library. Havok is Y-up, forward is -Z.
CAMERA = np.array([[.20, 0, -.98], [0, 1, 0]])
CAMERA[0] /= np.linalg.norm(CAMERA[0])


def project(vector):
    return vector @ CAMERA.T


def heading(vector):
    # At a view-axis crossing the projected direction is undefined. Interpolate
    # across only those samples, on the unwrapped branch of the angle.
    valid = np.flatnonzero(np.linalg.norm(vector, axis=1) > 1e-5)
    if not valid.size:
        return np.zeros(len(vector))
    degrees = np.unwrap(angle(vector[valid]), period=360)
    return np.interp(np.arange(len(vector)), valid, degrees)


def local_offset(vector, degrees):
    radians = np.radians(degrees)
    cosine, sine = np.cos(radians), np.sin(radians)
    x, y = vector.T
    return np.column_stack((x * cosine + y * sine, y * cosine - x * sine))


def retarget(pos, rotations, frame_time, bones, weapon):
    setup = {b["name"]: np.array([b.get("x", 0), b.get("y", 0)]) for b in bones}
    times = np.round(np.arange(len(pos["Pelvis"]) + 1) * frame_time, 6).tolist()
    tracks = {}

    def keys(name, kind, fields, values):
        # Spine's duration is the last key time. Hold the last source sample
        # through its full frame instead of shortening the clip by one frame.
        rows = np.round(values, 5).tolist()
        tracks.setdefault(name, {})[kind] = [
            dict(zip(fields, row), time=t) for t, row in zip(times, rows + rows[-1:])
        ]

    def translate(name, offsets):
        keys(name, "translate", ("x", "y"), offsets)

    hip = project(pos["Pelvis"]).copy()
    hip[:, 0] -= hip[0, 0]
    # Keep vertical root motion, including jumps that start in mid-air.
    translate("hips", hip * LEG_UNITS + [0, 4] - setup["hips"])
    chest = heading(project(pos["Neck"] - pos["Pelvis"])) - 90
    neck = heading(project(pos["Head"] - pos["Neck"])) - 90
    # The painted head includes a full face above the neck pivot. Keep it
    # close to the torso when the source chin is tucked against the chest.
    head = chest + .45 * wrap(neck - chest)
    world = {"hips": 0, "chest": chest, "head": head}

    for side, src in SIDES.items():
        arm, forearm, hand = (side + suffix for suffix in ("-arm", "-forearm", "-hand"))
        thigh, shin, foot = (side + suffix for suffix in ("-thigh", "-shin", "-foot"))
        # Locate the shoulder relative to the neck. Keep the head and dress at
        # their original scale even while turning or crossing the arms.
        shoulder = project(pos[src + "UpperArm"] - pos["Neck"])
        anchor = setup["head"] + local_offset(shoulder * 65, chest)
        translate(arm, anchor - setup[arm])
        parent_scale = 1
        for name, start, end in ((arm, "UpperArm", "Forearm"), (forearm, "Forearm", "Hand")):
            segment = pos[src + end] - pos[src + start]
            screen = project(segment)
            world[name] = heading(screen) + 90
            # Uniform local scaling avoids shear in the glove and grip. A
            # minimum silhouette keeps a limb visible when pointing at camera.
            length = np.maximum(np.linalg.norm(segment, axis=1), 1e-6)
            scale = np.clip(np.linalg.norm(screen, axis=1) / length, .50, 1)
            ratio = scale / parent_scale
            keys(name, "scale", ("x", "y"), np.column_stack((ratio, ratio)))
            parent_scale = scale
        world[hand] = world[forearm]
        keys(hand, "scale", ("x", "y"), np.column_stack((1 / parent_scale, 1 / parent_scale)))

        # Reposition the three weighted stocking pivots. Independent bone
        # translations preserve actual knee/ankle screen positions during turns.
        upper = project(pos[src + "Calf"] - pos[src + "Thigh"]) * LEG_UNITS
        lower = project(pos[src + "Foot"] - pos[src + "Calf"]) * LEG_UNITS
        socket = project(pos[src + "Thigh"] - pos["Pelvis"]) * LEG_UNITS
        translate(thigh, socket - setup[thigh])
        for name, child, segment in ((thigh, shin, upper), (shin, foot, lower)):
            # The painted mesh has wide horizontal cross sections. Turning
            # those sections fully with the joint folds the image at the knee.
            turn = wrap(heading(segment) - angle(setup[child]))
            world[name] = np.clip(turn * .28, -16, 16)
            translate(child, local_offset(segment, world[name]) - setup[child])
        toe = project(pos[src + "Toe0"] - pos[src + "Foot"])
        world[foot] = np.clip(np.degrees(np.arctan2(toe[:, 1], np.abs(toe[:, 0]))) + 26, -20, 25)

    # +X on the grip is the long axis of the painted saber. Preserve the
    # independent R_Weapon orientation, including wrist rolls and reversals.
    world["weapon"] = heading(project(rotations["R_Weapon"].apply([1., 0., 0.])))
    for bone in bones:
        name = bone["name"]
        if name not in world or name == "hips":
            continue
        rotation = world[name] - world[bone["parent"]]
        rotation = np.unwrap(wrap(rotation), period=360)
        keys(name, "rotate", ("value",), rotation[:, None])
    attachment = None if weapon == "none" else weapon
    animation = {"bones": tracks, "slots": {"saber": {"attachment": [{"name": attachment}]}}}
    animate_cloth(animation, shoulders=pos["R_UpperArm"] - pos["L_UpperArm"])
    return animation


def write_json(path, data):
    encoded = json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    path.write_text(encoded + "\n", encoding="utf-8")


def convert_batch(job):
    number, entries, args = job
    rig = json.loads(args.rig.read_text(encoding="utf-8-sig"))
    rig["skeleton"]["images"] = "./images/"
    rig["animations"] = {}
    bind_cloth(rig)
    source = source_rig(args.havok / "extract_chrbnd/c0000.HKX")
    filename = f"dafeiyu-actions-{number:03}.json"
    catalog, skipped = {}, {}
    for name, info in entries:
        try:
            bake = json.loads((args.havok / "all_bake" / (name + ".json")).read_bytes())
            count = len(bake["frames"])
            step = bake["frame_duration"]
            tracks = bake["track_to_bone"]
            if count < 1 or count != info["frames"] or step <= 0 or abs(1 / step - info["fps"]) > .01:
                raise ValueError("frame count or rate differs from viewer index")
            # Some a071 bakes append a 151st transform after the entire
            # c0000 hierarchy. It cannot be a parent of any of its 150 bones.
            if tracks == list(range(len(source[0]) + 1)):
                tracks = tracks[:-1]
                bake["track_to_bone"] = tracks
                bake["frames"] = [frame[:-1] for frame in bake["frames"]]
            if min(tracks) < 0 or max(tracks) >= len(source[0]) or len(set(tracks)) != len(tracks):
                raise ValueError("invalid Havok track mapping")
            positions, rotations = source_motion(source, bake)
            animation = retarget(positions, rotations, step, rig["bones"], args.weapon)
        except (ValueError, FileNotFoundError) as exc:
            skipped[name] = str(exc)
            continue
        rig["animations"][name] = animation
        catalog[name] = {"file": filename, "frames": count, "fps": info["fps"],
                         "frameDuration": step, "events": info.get("events", [])}
    if catalog:
        write_json(args.output / filename, rig)
    print(f"{filename}: {len(catalog)} animations", flush=True)
    return catalog, skipped


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="animation directory or viewer/ containing index.json")
    parser.add_argument("output", type=Path, help="new directory for Spine JSON, textures and catalog")
    parser.add_argument("--havok", type=Path, default=Path(tempfile.gettempdir()) / "opencode/jx_work",
                        help="directory containing extract_chrbnd/c0000.HKX and all_bake/")
    select = parser.add_mutually_exclusive_group(required=True)
    select.add_argument("--clips", nargs="+", metavar="ID_OR_GLOB", help="IDs or quoted globs")
    select.add_argument("--all", action="store_true", help="convert every clip in the index")
    parser.add_argument("--rig", type=Path, default=RIG, help="Dafeiyu skeleton JSON path")
    parser.add_argument("--batch-size", type=int, default=150)
    parser.add_argument("--jobs", type=int, default=4)
    parser.add_argument("--weapon", choices=("saber", "none"), default="saber")
    args = parser.parse_args()
    if min(args.batch_size, args.jobs) < 1:
        parser.error("--batch-size and --jobs must be positive")
    if not (args.havok / "extract_chrbnd/c0000.HKX").is_file() or not (args.havok / "all_bake").is_dir():
        parser.error("pass --havok with the original c0000.HKX and all_bake directory")
    source = args.source / "viewer" if (args.source / "viewer/index.json").is_file() else args.source
    index = json.loads((source / "index.json").read_text(encoding="utf-8-sig"))
    if index["version"] != 1:
        parser.error("unsupported viewer index version")
    available = index["anims"]
    selected = set(available) if args.all else set()
    for pattern in args.clips or []:
        found = fnmatch.filter(available, pattern)
        if not found:
            parser.error(f"no animation matches {pattern}")
        selected.update(found)
    rig = json.loads(args.rig.read_text(encoding="utf-8-sig"))
    if not rig["skeleton"]["spine"].startswith("4.2"):
        parser.error("--rig must use Spine 4.2")
    if args.output.exists():
        parser.error("output already exists; choose a new directory")
    ids = sorted(selected)
    args.output.mkdir(parents=True)
    for suffix in (".atlas", ".png"):
        file = args.rig.with_suffix(suffix)
        shutil.copyfile(file, args.output / file.name)
    shutil.copytree(args.rig.parent / "images", args.output / "images")
    catalog, skipped = {}, {}
    jobs = [(offset // args.batch_size + 1, [(name, available[name]) for name in ids[offset:offset + args.batch_size]], args)
            for offset in range(0, len(ids), args.batch_size)]
    with ProcessPoolExecutor(max_workers=min(args.jobs, len(jobs))) as pool:
        for done, errors in pool.map(convert_batch, jobs):
            catalog.update(done)
            skipped.update(errors)
    write_json(args.output / "catalog.json", {"animations": catalog, "skipped": skipped})
    print(f"Exported {len(catalog)}/{len(selected)} animations to {args.output}", flush=True)
    return bool(skipped or not catalog)


if __name__ == "__main__":
    raise SystemExit(main())
