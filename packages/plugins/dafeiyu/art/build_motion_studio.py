"""Build a portable, file:// motion viewer from a Spine library and original Havok bakes."""

import argparse
import base64
import gzip
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import shutil
import subprocess
import tempfile

import numpy as np

from motion_labels import build_labels
from retarget_hunt import source_motion, source_rig

JOINTS = [
    "Pelvis", "Neck", "Head", "R_UpperArm", "R_Forearm", "R_Hand",
    "L_UpperArm", "L_Forearm", "L_Hand", "R_Thigh", "R_Calf", "R_Foot",
    "R_Toe0", "L_Thigh", "L_Calf", "L_Foot", "L_Toe0",
]


def compact(value):
    return json.dumps(value, separators=(",", ":"), allow_nan=False)


def packed(raw):
    return base64.b64encode(gzip.compress(raw, compresslevel=2, mtime=0)).decode()


def build_group(job):
    args, number, filename, items = job
    skeleton = source_rig(args.havok / "extract_chrbnd/c0000.HKX")
    library = json.loads((args.library / filename).read_bytes())
    clips = library.pop("animations")
    if set(items) != set(clips):
        raise ValueError(f"Catalog mismatch in {filename}")
    payload = {}
    for key, meta in items.items():
        bake = json.loads((args.havok / "all_bake" / (key + ".json")).read_bytes())
        if len(bake["frames"]) != meta["frames"] or bake["frame_duration"] != meta["frameDuration"]:
            raise ValueError(f"Source timing mismatch for {key}")
        # Five a071 animations have an extra, non-skeleton transform.
        if bake["track_to_bone"] == list(range(len(skeleton[0]) + 1)):
            bake["track_to_bone"].pop()
            for frame in bake["frames"]:
                frame.pop()
        pos, rotations = source_motion(skeleton, bake)
        tip = pos["R_Hand"] + .76 * rotations["R_Weapon"].apply([1, 0, 0])
        xyz = np.stack([pos[name] for name in JOINTS] + [tip], axis=1)
        xyz -= pos["Pelvis"][0] * [1, 0, 1]
        if not np.isfinite(xyz).all():
            raise ValueError(f"Invalid positions in {key}")
        payload[key] = [packed(xyz.astype("<f4").tobytes()), packed(compact(clips.pop(key)).encode())]
    # Separate local scripts avoid file:// fetch restrictions. Decode just the selected clip.
    script = f"document.currentScript.motion=[{compact(library)},{compact(payload)}]"
    (args.output / "data" / f"{number}.js").write_text(script, encoding="utf8")
    print(filename, len(items), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("library", type=Path)
    parser.add_argument("runtime", type=Path, help="installed @esotericsoftware/spine-canvas 4.2 directory")
    parser.add_argument("--havok", type=Path, default=Path(tempfile.gettempdir()) / "opencode/jx_work")
    parser.add_argument("--jobs", type=int, default=6)
    parser.add_argument("--ui-only", action="store_true", help="refresh viewer files in a previously built library")
    args = parser.parse_args()
    args.output = args.library / "studio"
    (args.output / "data").mkdir(parents=True, exist_ok=True)
    version = json.loads((args.runtime / "package.json").read_bytes())["version"]
    if not version.startswith("4.2."):
        parser.error("Spine Canvas 4.2 is required")
    catalog = json.loads((args.library / "catalog.json").read_bytes())["animations"]
    groups, listing = {}, {}
    for name, meta in catalog.items():
        filename = meta["file"]
        groups.setdefault(filename, {})[name] = meta
    for number, items in enumerate(groups.values()):
        for key, value in items.items():
            listing[key] = [number, value["frames"], value["frameDuration"]]
    atlas = (args.library / "dafeiyu.atlas").read_text(encoding="utf8")
    (args.output / "motion.js").write_text(
        f"const listing={compact(listing)}, atlasText={compact(atlas)}, runtimeVersion={compact(version)}",
        encoding="utf8",
    )
    shutil.copyfile(args.runtime / "dist/iife/spine-canvas.min.js", args.output / "spine.js")
    shutil.copyfile(args.runtime / "LICENSE", args.output / "SPINE-LICENSE.txt")
    shutil.copyfile(args.library / "dafeiyu.png", args.output / "dafeiyu.png")
    if not args.ui_only:
        jobs = [(args, i, filename, items) for i, (filename, items) in enumerate(groups.items())]
        with ProcessPoolExecutor(max_workers=args.jobs) as pool:
            list(pool.map(build_group, jobs))
    build_labels(args.output, catalog)
    shutil.copyfile(Path(__file__).with_name("motion_studio.html"), args.output / "index.html")
    subprocess.run(["node", Path(__file__).with_name("export-beasts.cjs"), args.output], check=True)
    print(len(listing), "clips in", args.output)


if __name__ == "__main__":
    main()
