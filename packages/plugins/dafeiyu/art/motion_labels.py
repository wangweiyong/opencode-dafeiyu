"""Build searchable movement labels from the packed 3D poses. No model or network required."""
import base64
import csv
import gzip
import json
import math
from collections import defaultdict

import numpy as np


def poses(studio):
    for file in sorted((studio / "data").glob("*.js"), key=lambda p: int(p.stem)):
        _, clips = json.loads(file.read_text(encoding="utf8").split("=", 1)[1])
        for name, (data, _) in clips.items():
            yield name, np.frombuffer(gzip.decompress(base64.b64decode(data)), "<f4").reshape(-1, 18, 3)


def features(xyz, dt):
    hip = xyz[:, 0]
    point = xyz - hip[:, None]
    hand = point[:, 5]
    tip = point[:, 17]
    feet = xyz[:, [11, 15], 1]
    shoulder = point[:, 3] - point[:, 6]
    axis = point[:, 9] - point[:, 13]

    def turn(v):
        a = np.unwrap(np.arctan2(v[:, 2], v[:, 0]))
        return round(math.degrees(np.ptp(a)))

    def span(v):
        return float(np.linalg.norm(np.ptp(v, axis=0)))

    def speed(v):
        return float(np.max(np.linalg.norm(np.diff(v, axis=0), axis=-1), initial=0) / dt)

    # Compare over a short window in seconds so slow and high-fps clips remain comparable.
    lag = min(len(xyz) - 1, max(1, round(.14 / dt)))
    delta = tip[lag:] - tip[:len(tip)-lag]
    peak = int(np.argmax(np.linalg.norm(delta, axis=1)))
    dx, dy, dz = delta[peak]
    end = peak + lag
    grip = tip[end] - hand[end]
    forward = float(hand[peak, 2] - hand[end, 2])
    # Measure alternation between feet, ignoring small changes at rest.
    stride = point[:, 11, 2] - point[:, 15, 2]
    steps = np.sign(stride[np.abs(stride) > .17])
    # Root travel is often stripped. Treat leg extension as a cue, not measured travel.
    near = max(1, len(hip)//8)
    baseline = float(np.median(hip[:near, 1]))
    finish = float(np.median(hip[-near:, 1]))
    alignment = float(np.dot(grip, delta[peak]) / (.76 * max(.001, np.linalg.norm(delta[peak]))))
    wind = max(1, round(.22 / dt))
    hold = peak >= wind and np.linalg.norm(tip[peak]-tip[peak-wind]) < .28
    phase = np.linalg.norm(delta, axis=1) / max(.001, lag*dt)
    fast = np.flatnonzero(phase > max(9, phase[peak]*.66))
    bursts = int(1 + np.sum(np.diff(fast)*dt>.18)) if len(fast) else 0
    return dict(start=baseline, finish=finish, aligned=alignment, hold=hold, bursts=bursts, turn=turn(shoulder), spin=turn(axis), step=int(np.count_nonzero(np.diff(steps))),
                body=span(hip), h=float(np.ptp(hip[:,1])), low=float(hip[:,1].min()), up=float(hip[:,1].max()),
                neck=float(point[:,1,1].min()), air=float(feet.min(axis=1).max()), spread=float(np.ptp(stride)),
                arm=span(hand), tip=span(tip), left=span(point[:,8]), high=float(hand[:,1].max()),
                peak=peak, end=end, slash=speed(tip), forward=forward,
                sweep=math.hypot(dx,dz), down=float(-dy), side=float(np.ptp(hip[:,0])),
                foot=max(span(point[:,11]), span(point[:,15])),
                guard=float(np.mean((np.linalg.norm(hand-point[:,8],axis=1)<.38)&(hand[:,1]>.20)&(hand[:,2]<-.18))))

def classify(name, f, duration):
    family, suffix = int(name[1:4]), int(name[5:11])
    strong = f["slash"] >= 15 and f["arm"] > .8 and f["tip"] > 1.5
    aerial = f["air"] > .42 and f["h"] > .38 and f["up"] > 1.15
    twist = min(f["turn"], f["spin"])
    reversed_body = f["neck"] < -.22
    lunge = f["spread"] > 1.55 and f["low"] < .69 and f["forward"] > .48
    tags = []
    if strong:
        if twist >= 270 and not reversed_body:
            move = "回旋斩"
        elif f["down"] > max(.9, f["sweep"]*.85):
            move = "跳劈" if aerial else "下劈"
        elif f["down"] < -max(.72, f["sweep"]*.75):
            move = "上挑"
        elif f["aligned"] > .86 and f["forward"] > .44 and f["turn"] < 125:
            move = "突刺"
        elif f["sweep"] > 1 and abs(f["down"]) < .65*f["sweep"]:
            move = "横斩"
        else:
            move = "斜斩"
        tags.append(move)
        if f["bursts"] > 1:
            tags.append("连击")
        if f["hold"]:
            tags.append("蓄力")
        if lunge:
            tags.append("突进")
    if aerial:
        tags.append("跃起")
    if f["h"] > .23 and .27 < f["low"] < .58:
        tags.append("压低重心")
    # Only direct pose observations get high confidence. Tactical intent is never measured.
    def result(group, label, confidence, reason):
        extras = [tag for tag in tags if tag != label]
        return [group, label, confidence, extras, reason, f["peak"], f["end"]]

    if f["body"] < .08 and max(f["arm"], f["left"], f["foot"]) < .14:
        return result("基础动作", "静止姿态" if duration < .6 else "待机", "高",
                      "髋部与双手的活动范围都很小。")
    if family == 0 and 80000 <= suffix < 82000:
        return result("特殊技能", "表情动作", "中", "原脚本的 GestureID 使用 80000 起的编号段。")
    if family >= 400 and 45000 <= suffix < 45200:
        return result("特殊技能", "法术动作", "中" if suffix in (45020,45011,45012) else "低",
                      "原脚本检查 45011、45012、45020 号施法动作，同段其余编号为类推。")
    if f["low"] < .32 and f["finish"] - f["start"] > .42:
        return result("受击", "起身", "中", "片尾髋部明显高于片头，曾接近地面。")
    if f["low"] < .32 and f["start"] - f["finish"] > .42:
        return result("受击", "倒地", "中", "片尾髋部明显低于片头，曾接近地面。")
    if reversed_body and f["low"] < .6 and f["start"] > .52 and f["finish"] > .52:
        tags.append("闪避")
        return result("位移", "翻滚", "中", "躯干一度倒转、重心降低，随后恢复直立。")
    if f["guard"] > .64 and not strong:
        return result("防御", "格挡姿态", "低", "双手长时间靠近并举在胸前，也可能是持物或施法。")
    if strong:
        reason = f"第 {f['peak']+1}–{f['end']+1} 帧内右手延长线变化最明显。"
        if move == "回旋斩":
            reason += "肩线和髋线均转过至少 270°。"
        elif move == "突刺":
            reason += "右手前伸，延长线和运动方向接近。"
        elif move in ("下劈","跳劈","上挑"):
            reason += "轨迹的竖直分量较大。"
        else:
            reason += "依据轨迹的水平、竖直分量推测挥动方向。"
        if 40000 <= suffix < 45000 and family >= 400:
            tags.append("战技")
            return result("特殊技能", move, "低", reason+"战技归类仅参考动作编号段。")
        if f["hold"] or (move in ("下劈","跳劈") and f["high"] > .69 and f["down"] > 1.65):
            reason += "挥动前短暂停留或自高处下落，重击为推测。"
            return result("重攻击", move, "低", reason)
        return result("普通攻击", move, "中" if 30000 <= suffix < 40000 and move != "斜斩" else "低", reason)
    if aerial:
        return result("位移", "跳跃", "中", "双脚同时抬高，髋部高度也明显变化。")
    if f["step"] >= 2 and f["spread"] > .72 and f["h"] < .32 and twist < 115:
        return result("基础动作", "奔跑" if f["step"]/duration > 2.5 else "行走", "中",
                      "双脚交替迈出，按每秒交替次数区分步态。")
    if f["side"] > .21 and f["low"] < .78 and duration < 1.65:
        tags.append("闪避")
        return result("位移", "侧闪", "低", "短时间内髋部侧移且重心偏低，闪避用途待确认。")
    if twist >= 85 and f["neck"] > .16:
        return result("基础动作", "转身", "中", "肩线和髋线都在水平面内明显转动。")
    if f["spread"] > 1.1 and f["low"] < .68:
        return result("位移", "跨步", "低", "双脚前后间距变化较大，髋部下沉。")
    if f["arm"] > .35 or f["left"] > .35:
        return result("基础动作", "手部动作", "低", "手部相对躯干有明显变化，用途待确认。")
    return result("待辨认", "姿态变化", "低", "运动特征不足，暂不推测用途。")


def build_labels(studio, catalog):
    labels, timelines = {}, {}
    with (studio / "动作分类.csv").open("w", encoding="utf-8-sig", newline="") as file:
        rows = csv.writer(file)
        rows.writerow(["动作编号","推测分类","推测动作","附加标签","置信度","依据","帧数","帧率","时长(秒)",
                       "肩线转角范围(度)","髋部高度差(米)","右手轨迹包围盒对角线(米)","TAE 来源及事件数","Spine 分包"])
        for name, points in poses(studio):
            meta = catalog[name]
            dt = meta["frameDuration"]
            if len(points) != meta["frames"]:
                raise ValueError(name)
            f = features(points, dt)
            duration = len(points)*dt
            label = classify(name, f, duration)
            metrics = [f["turn"], round(f["h"], 2), round(f["arm"], 2)]
            labels[name] = label + metrics
            sources = defaultdict(list)
            for e in meta["events"]:
                sources[f"{e['tae']} · {e['taeId']}"].append([e["start"], e["end"], e["type"]])
            if sources:
                timelines[name] = {k:sorted(v) for k,v in sources.items()}
            rows.writerow([name,label[0],label[1]," / ".join(label[3]),label[2],label[4],len(points),meta["fps"],
                           round(duration,4),*metrics," | ".join(f"{k} ({len(v)})" for k,v in sources.items()),meta["file"]])
    if labels.keys() != catalog.keys():
        raise ValueError("Packed motions and catalog differ")
    payload = json.dumps([labels,timelines], ensure_ascii=False, separators=(",", ":"))
    (studio / "labels.js").write_text("const [labels,timelines]="+payload, encoding="utf8")
