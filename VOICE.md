# 本机语音识别

在 Windows 上完整解压 Magic 动效仓库，双击 `start.cmd`。在打开的本机工作台里导入含人声的视频，点「识别口播」。识别完成后试听并校对人名、品牌、数量、否定词和断句，再检查关键词落点。中文时间通常细到单字，英文可能按单词或词元分段。模型输出的时间是估计值。

把一个 `.magic` 文件拖到 `start.cmd` 上，可以启动工作台并打开该项目。关闭命令窗口会停止服务，关闭前请保存编辑。

## 准备环境

识别功能用 Python 3.10 或更高版本、FFmpeg、NumPy、ONNX Runtime 和 SenseVoiceSmall 模型。离线包不带模型。使用其他电脑时，先确保 Python 和 FFmpeg 可用。缺 Python 依赖时，可以在对应 Python 环境中运行下面的命令。

```powershell
python -m pip install numpy onnxruntime
```

准备与 sherpa-onnx 兼容的 SenseVoiceSmall CTC 量化模型，把配套的 `model.int8.onnx` 和 `tokens.txt` 放入 `serve.py` 同级的 `models` 目录，或在 PowerShell 中指定已有模型目录和 FFmpeg 可执行文件。请只使用自己信任的文件。以下路径需要换成本机的实际位置。

```powershell
$env:MAGIC_SENSEVOICE_DIR = 'D:\Models\SenseVoiceSmall'
$env:MAGIC_FFMPEG = 'D:\Tools\ffmpeg\bin\ffmpeg.exe'
python -I -B -X utf8 .\serve.py
```

工作台优先读取上述环境变量，也能复用 PATH 中的 FFmpeg 和已识别版本的 WorkBuddy 本机资源。可加 `--project "D:\Videos\我的项目.magic"` 打开指定项目。默认端口为 8765，冲突时自动另选端口。使用 `--no-browser` 只启动服务，打开窗口打印的本机网址即可。

## 限制与隐私

- GitHub Pages 和双击 HTML 打开的页面可以使用已有字幕或项目。自动语音识别需要从本机启动器进入。
- 单个文件最多 1 GiB，音频上限 30 分钟。建议使用浏览器能够播放的含音轨 MP4。文件过大、没有音轨、浏览器或解码器不支持时，可先导入校准过的 SRT。
- 服务只监听本机回环地址。视频由浏览器交给本机 FFmpeg，在内存中解码并分段识别。服务不保存上传的媒体，不调用外部识别接口。带 `--project` 启动时，同一工作台可读取这一个项目文件，使用后请及时关闭窗口。
- 同时只运行一次识别任务。点击识别后请等本次任务完成，再处理下一条。
