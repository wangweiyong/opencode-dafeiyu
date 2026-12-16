# 烬鲸 · Ember Whale

OpenCode 桌面端启动动画。参考用户提供的《恶魔 DSH 生产力平台，开机演示动画展示！》录屏，用 SVG 绘制鲸形标志、扫描线、裂纹、雷达和冲击环。动画在本地播放，约 21 秒，无音轨。画面中的阶段和仪表为动画设计，不表示真实的加载进度。

- 单击画面或按 Esc 跳过。后台初始化仍然需要正常完成。
- 在命令面板搜索「重播」或 `Replay Ember Whale startup` 可以再次播放。
- 首次引导、设置窗口和启用了系统「减少动态效果」的窗口保留原启动页。

## 本地安装

在仓库根目录执行 `bun run --cwd packages/plugins/ember-whale build`。将插件目录的绝对文件 URL 加入 OpenCode 配置中已有的 `plugins` 数组。保留原有条目。

```json
{ "package": "file:///E:/git_clone/opencode/opencode/packages/plugins/ember-whale" }
```

自动播放需要包含本分支 `packages/desktop/src/renderer/startup/splash.tsx` 改动的客户端。其他支持 GUI 插件的桌面版本可使用重播命令。

## 工作方式

桌面端可能早于插件显示启动页。插件激活时将 SVG 图片写入本地缓存 `opencode.desktop.startup-art`，并通知仍在显示的启动页。若首次激活时已经进入工作区，下一次启动即可看到。桌面端仅通过图片元素显示缓存，读取后移除，由启用的插件重新写入。若直接在程序关闭时删除配置，已缓存的画面可能再播放一次。

使用 `OPENCODE_CHANNEL=local` 构建的桌面端还会把本插件的 `src/whale.svg` 打包为默认开屏。没有缓存时，启动页直接播放内置资源。停用插件会移除重播命令，本地构建仍保留烬鲸开屏。首次引导、设置窗口和系统「减少动态效果」设置仍然优先。

其他构建可在插件设置中停用或移除对应配置，恢复默认启动页。无需删除用户数据。
