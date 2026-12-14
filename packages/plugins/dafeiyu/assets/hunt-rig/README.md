# 大肥鱼 · 刀术动作资源

五段刀术、跑步、待机、闪避、受击、庆祝和鲸偶招式共用一套 Spine 4.2 骨架、11 个绘制插槽和一张透明纹理图集。角色朝右，脚下为原点。动作以原素材编号命名，均为 30 fps，适合单次播放。

| 动画名 | 招式 | 帧数 | 时长 | 动作设计 |
| --- | --- | ---: | ---: | --- |
| `a002_000000` | 蓄潮斩 | 91 | 3.03 秒 | 后撤蓄力，过肩出刀，斜向下收势 |
| `a002_000030` | 架刀反切 | 61 | 2.03 秒 | 立刀格挡，压腕后向外反切 |
| `a002_000100` | 伏身突刺 | 61 | 2.03 秒 | 压低重心，跨步平刺，在伸展位稍作停顿 |
| `a002_004000` | 跃潮下劈 | 73 | 2.43 秒 | 屈膝起跳，空中举刀，落地下劈 |
| `a002_019000` | 反手快斩 | 17 | 0.57 秒 | 从低位反手挑起，迅速回到守势 |

## 使用

在 Spine 4.2 选择 **Import Data**，打开 `dafeiyu.json`。保留旁边的 `images/` 目录，便于在编辑器中替换头发、衣服和武器。游戏端可以配套加载 `dafeiyu.json`、`dafeiyu.atlas` 和 `dafeiyu.png`。这批资源已在官方 `@esotericsoftware/spine-canvas` 4.2.120 上逐帧播放验证。[Spine 数据导入说明](https://esotericsoftware.com/spine-import)

左右腿分别使用 `rear-leg.png` 和 `lead-leg.png`。每条腿从白袜到鞋底是一张连续画稿，膝盖附近的顶点由上下两段骨骼共同控制，鞋底只跟随脚骨。使用 Spine Canvas 绘制时，将 `SkeletonRenderer.triangleRendering` 设为 `true` 以显示加权网格。

## 源动作映射

动作取自剑心修罗示例。重定向使用 `c0000.HKX` 的 150 骨动画骨架、绑定姿势和每段的 `track_to_bone` 表。先合成三维关节姿势，再投影到右向三分之四视角，保留大肥鱼的头身比和四肢长度。

| 原骨骼 | 大肥鱼骨骼或控制点 |
| --- | --- |
| Pelvis、Neck、Head | 骨盆位移、躯干与头部倾角 |
| R / L UpperArm、Forearm、Hand | 近侧与远侧的肩肘腕链 |
| R_Weapon | 挂在持刀手上的武器及刀身转角 |
| R / L Thigh、Calf、Foot | 膝部弯曲和空中的落脚方向；着地时鞋底固定 |

招式名、蓄力、出手、刀光及收招是为大肥鱼编排的。原轨道提供姿态变化和时间基准，其中伏身突刺的原片段尤其接近静态架势。头发用延迟转动随身体摆动。

资源包中附有 `retarget_hunt.py`。将 `numpy` 和 `scipy` 装入本地 Python 环境后，运行 `python retarget_hunt.py <jx_work目录>` 即可重新生成。这一目录需含 `extract_chrbnd/c0000.HKX` 和 `out/bake_a002_*.json`。在仓库中，脚本位于 `packages/plugins/dafeiyu/art/`。新增动作时，可复用相同关节映射，在 `CLIPS` 中指定编号和招式节拍，在 `STEPS` 中指定迈步和落脚帧。

战斗通用动作在同一骨架中以 ready、run、slip、retreat、counter、blade、stagger、cheer、cannon 和 hammer 命名。art/bake-hunter.cjs 使用同一台正交镜头导出所有动作。跑步按步幅循环，鲸偶和刀通过同一个手部插槽切换。

## 批量转换查看器里的动作

在仓库根目录运行以下命令。需要 Python 3.10+、NumPy 和 SciPy。工具从 `viewer/index.json` 读取动作编号、帧数、帧率和事件，从 `--havok` 指定的目录读取 `extract_chrbnd/c0000.HKX` 和 `all_bake/<动作编号>.json`。默认目录为 `$env:TEMP/opencode/jx_work`。请使用同一套原始骨架和烘焙轨道。旧版 `pack.bin` 的骨骼顺序与原始轨道不一致，已停用。

```powershell
python packages/plugins/dafeiyu/art/retarget_viewer.py "F:/AI Gameplay Explore/eldenring_2d_animations" ./dafeiyu-action-sample --clips a002_004050 "a002_019*"
python packages/plugins/dafeiyu/art/retarget_viewer.py "F:/AI Gameplay Explore/eldenring_2d_animations" ./dafeiyu-action-library --all
```

用 `catalog.json` 查原始动作编号，对应的 `dafeiyu-actions-*.json` 可用 **Import Data** 导入。各包共享 `images/`、`dafeiyu.atlas` 和 `dafeiyu.png`，默认每包 150 条，可通过 `--batch-size` 调整。原始帧率和 TAE 事件帧范围可在目录索引中查到。事件类型沿用源编号。

批量转换按原始帧间隔采样，最后一帧保留一个帧间隔。固定正交镜头投影髋、膝、踝的位置以及躯干、手臂和持刀骨骼的方向。头部倾角、鞋尖角度和手臂缩短幅度按大肥鱼的比例限制。空手动作可用 `--weapon none` 导出。游戏里的冲刺距离、命中判定和落脚仍需单招校准。精修招式和桌宠使用的游戏资产由原有工具维护。

## 离线动作观察室

在仓库根目录执行以下命令。第二个参数为本机已安装的 `@esotericsoftware/spine-canvas` 4.2 包目录。原始动作默认从同一个 `jx_work` 目录读取，也可传入 `--havok`。

```powershell
python -B packages/plugins/dafeiyu/art/build_motion_studio.py ./dafeiyu-action-library "$env:TEMP/dafeiyu-hunt-rig-qa/node_modules/@esotericsoftware/spine-canvas"
```

用 Edge 或 Chrome 打开输出的 `studio/index.html`。整个 `studio` 目录可一起复制，播放时无需 Python 或本地服务器。修改动作数据后重新构建。仅修改界面时，可用 `--ui-only` 更新已有页面。

左侧人偶使用原始 3D 关节，蓝线表示右手持刀方向。右侧直接播放打包时保存的 Spine 动作。搜索动作编号后按回车打开第一条结果。空格播放或暂停，左右键逐帧，上下键切换动作。拖动左图旋转，滚轮缩放，Shift 加拖动平移，双击恢复对齐视角。收藏保存在当前浏览器的本地存储中。

### 中文分类与事件

左侧按分类、标签、置信度和帧率组合筛选。用空格分隔多个关键词可同时匹配，例如 `回旋斩 连击`。右上角的 `动作分类.csv` 包含全库的推测标签、依据、运动统计、事件来源和 Spine 文件名。

`motion_labels.py` 按三维关节轨迹和编号段推测动作。高置信度只用于运动范围很小的姿态，中、低表示动作外形或用途推测，不能代替作者命名。突进依据跨步幅度、重心和手部前伸推断。原始动作可能缺少根位移，无法据此确定实际前进距离。右手延长线的变化范围按约 0.14 秒的滑动窗口计算。蓄力、连击等标签只描述视觉线索。

点击「依据与事件」查看说明和 TAE 事件。每个来源文件和记录编号单独展示。保留原始类型号，界面帧号从 1 开始，点击事件可定位到起始帧。事件类型和运动高峰均未标定为命中判定。修改分类规则后加 `--ui-only` 即可从已有分包重新生成标签和表格。

### 后发与裙摆

`art/secondary_motion.py` 把后发和裙装绑定为 Spine 加权网格。发根固定在头部，发中和发梢按不同频率跟随。裙摆的后、中、前三处分别随重心升降和步幅摆动，腰线随躯干固定。批量动作还使用原始肩线的转向。后发按两节相连的摆计算，裙摆按相邻的三组摆计算。重力始终指向世界坐标的负 Y 轴，支点加速度、阻尼和关节角度限制共同影响摆幅。以不超过 1/120 秒的步长积分后写入 Spine 关键帧。回放、逐帧定位和慢放会采样同一条轨迹。没有额外的身体或地面碰撞解算。待机和跑步在导出前先模拟两个循环，使首尾衔接。

观察室的「发裙摆动」开关默认开启，关闭可在同一帧查看摆动骨骼归零的效果。开关不改变导出的数据。重新生成桌宠资源时需保留 `secondary_motion.py` 和 `retarget_hunt.py` 在同一目录，生成骨架后继续运行 `art/bake-hunter.cjs` 更新战斗图集。
