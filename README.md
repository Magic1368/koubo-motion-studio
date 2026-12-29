# Magic动效仓库 V3.6

[打开 266 款在线编辑器](https://magic1368.github.io/koubo-motion-studio/) · [剪映导入说明](./IMPORT.md) · [模板与兼容性](https://magic1368.github.io/koubo-motion-studio/about.html)

在浏览器中选择动效、修改文案、颜色、画幅与时长，再导出剪映专业版分层工程 ZIP。可在 Windows 桌面 Chrome 或 Edge 授权后直接新建本机草稿。支持横屏 1920×1080、竖屏 1080×1920、方形 1080×1080 以及 0.5 至 15 秒时长。

## 使用

1. 按编号或关键词查找模板。例如 [QF01 词尾放大圈注](https://magic1368.github.io/koubo-motion-studio/?id=QF01&aspect=wide)、[B5 荧光词条对照](https://magic1368.github.io/koubo-motion-studio/?id=B5&aspect=wide)、[NT 柱状图增长](https://magic1368.github.io/koubo-motion-studio/?id=NT_BAR-CHART-GROW&aspect=tall)。
2. 编辑画面。列表每行一项。可切换配色、修改三个色值，也可勾选透明背景。模板内容在当前页面暂存，刷新前请导出。
3. 如需添加到已有草稿，点击「导出剪映工程」→「下载动效视频 MP4」，在原项目的「素材」中点「导入」。视频会合并所有图层，透明处填充当前底色。视频导出需要浏览器支持 WebCodecs H.264 编码。
4. 如需新建独立分层草稿，点击「导出剪映工程」并生成 ZIP。按[导入说明](./IMPORT.md)写入新的草稿文件夹。网页直接写入与独立还原工具任选一种。

## 目录

| 组别 | 数量 |
| --- | ---: |
| 经典动效 | 110 |
| 起风讲题 QF | 8 |
| 口播版式 FX | 12 |
| 九帽动效 H9 | 70 |
| 栗噔噔 NT | 27 |
| 信息卡片 OS | 23 |
| 跟读字幕 HC | 16 |

公开版重绘部分场景和图标。复杂动作以图片序列叠加，文字转为剪映可编辑片段，个别效果会分字或分段。导出后请在剪映中核对字体、间距、遮罩和运动轨迹。部分剪映版本可能不识别外部明文草稿。

## 离线运行

下载本仓库 ZIP 并完整解压，用新版桌面 Chrome 或 Edge 打开 `index.html`。无需构建步骤、后端服务或第三方字体。编辑和工程生成都在浏览器本地完成。独立的可选还原工具 `restore.py` 使用 Python 3.9+ 标准库。
