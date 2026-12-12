# 大肥鱼桌宠

大肥鱼是一个 OpenCode 桌面 GUI 插件。它通过插件接口获取 CLI，在独立的临时工作区运行聊天和分步学习。桌宠窗口、阅读页、图集和学习技能都随插件构建。

## 在本地启用

在仓库根目录运行以下命令。

```powershell
bun install
bun run --cwd packages/plugins/dafeiyu build
```

将插件目录的绝对路径加入**桌面主服务**的 OpenCode 配置。保留已有的插件条目。例如，本机检出目录为 `E:\git_clone\opencode\opencode`。

```json
{
  "plugins": [
    "file:///E:/git_clone/opencode/opencode/packages/plugins/dafeiyu"
  ]
}
```

在使用此版本的桌面客户端中，插件加载后会显示大肥鱼。右键选择「关闭桌宠」会结束临时聊天。「窗口 → 打开大肥鱼」可以重新打开。要持续停用，在客户端的插件设置里停用 `@opencode/plugin-dafeiyu`。旧版的 `OPENCODE_FLAGS=pet_companion` 和 `experimental.pet_companion` 已由插件配置取代。

## 模型与会话

桌宠会读取 `OPENCODE_PET_CONFIG` 指向的模型配置，未指定时读取启动进程的 `OPENCODE_CONFIG`。要使用 HY4，请保留现有的默认 `model`、提供商配置和凭据环境变量。主聊天和临时追问使用同一模型选择。聊天历史随本次桌宠退出而清理。

## 桌面交互

左键点击会轻跳并打开或收起聊天，拖动可以移动桌宠。聊天框会根据桌面空间选择左右侧。在聊天框中可以附加文件或新建会话。复杂问题可打开独立学习页，逐步阅读、查看配图，并针对某一步临时追问。

空闲 45 秒后，大肥鱼会抱着玩偶打盹，点击或拖动会唤醒它。动画默认跟随系统的“减少动态效果”设置。希望桌宠始终播放跳跃和序列帧时，可以把该插件条目写成 `{ "package": "file:///E:/git_clone/opencode/opencode/packages/plugins/dafeiyu", "options": { "motion": "full" } }`。

桌宠图集使用「鲸鱼娘 · 大肥鱼」社区二创形象，仅供个人学习、交流。商业使用须另行取得授权。[素材来源与署名](https://github.com/mdd111/deepseek-dafeiyu-pet#署名与许可)
