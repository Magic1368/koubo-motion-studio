"""Optional, loopback-only Chinese speech recognition for Magic Studio."""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = Path(__file__).resolve().parent
MAX_BYTES = 1024**3
MAX_TIME = 1800
STATIC = set("""
index.html about.html studio.html style.css studio.css mark.svg
app.js catalog.js motion118.js motion148.js frames.js export.js mov.js
studio.js studio-render.js studio-project.js matching.js timeline-export.js
IMPORT.md README.md VOICE.md restore.py restore.zip
""".split())
TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
         '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
         '.md': 'text/plain; charset=utf-8', '.zip': 'application/zip'}
BUSY = threading.Lock()


def matches(path, sha):
    """Only auto-select the known binary and model builds from local archives."""
    try:
        if path.is_symlink() or not path.is_file():
            return False
        h = hashlib.sha256()
        with path.open('rb') as f:
            for block in iter(lambda: f.read(1024*1024), b''):
                h.update(block)
        return h.hexdigest() == sha
    except OSError:
        return False


def discover():
    work = Path.home() / 'WorkBuddy'
    configured = os.getenv('MAGIC_FFMPEG') or shutil.which('ffmpeg')
    binary = Path(configured).expanduser().resolve() if configured else None
    if not configured:
        for candidate in work.glob('*/ffmpeg_extracted/*/bin/ffmpeg.exe'):
            if matches(candidate, '3871eb128c2c33671cb6d89955a16c1ee52e086a8437627ca44ce3e1f8070133'):
                binary = candidate.resolve()
                break
    folder = os.getenv('MAGIC_SENSEVOICE_DIR')
    model = Path(folder).expanduser().resolve() if folder else ROOT / 'models'
    if not folder and not (model / 'model.int8.onnx').is_file():
        for candidate in work.glob('*/models/model.int8.onnx'):
            if (matches(candidate, 'c71f0ce00bec95b07744e116345e33d8cbbe08cef896382cf907bf4b51a2cd51')
                    and matches(candidate.parent / 'tokens.txt',
                                'f449eb28dc567533d7fa59be34e2abca8784f771850c78a47fb731a31429a1dc')):
                model = candidate.parent
                break
    if not binary or not binary.is_file() or (os.name == 'nt' and binary.suffix.lower() != '.exe'):
        return None, None, '未找到 FFmpeg，请按 VOICE.md 设置 MAGIC_FFMPEG。'
    if not all(importlib.util.find_spec(k) for k in ('numpy', 'onnxruntime')):
        return None, None, '请在运行工作台的 Python 中安装 numpy 和 onnxruntime。'
    if not all((model / k).is_file() for k in ('model.int8.onnx', 'tokens.txt')):
        return None, None, '未找到 SenseVoice，请按 VOICE.md 设置 MAGIC_SENSEVOICE_DIR。'
    return str(binary), model, '本机中文识别已就绪，识别结果和字级时间请试听校对。'


class InputError(Exception):
    pass


def atoms(view, start, stop):
    """Read the bounded box hierarchy of an ISO media container."""
    while start + 8 <= stop:
        size, tag = struct.unpack_from('>I4s', view, start)
        content = start + 8
        if size == 1 and content + 8 <= stop:
            size = struct.unpack_from('>Q', view, content)[0]
            content += 8
        elif size == 0:
            size = stop - start
        if start + size > stop or content > start + size:
            raise InputError('媒体容器不完整，请选用可播放的 MP4。')
        yield tag, start, content, start + size
        start += size


def fast_start(data):
    """Allow non-streamable MP4s through a pipe. Move only the index in RAM."""
    if data[4:8] not in (b'ftyp', b'mdat', b'moov', b'free', b'wide', b'skip'):
        return
    first = index = None
    for tag, a, b, c in atoms(data, 0, len(data)):
        if tag == b'mdat' and first is None:
            first = a
        if tag == b'moov':
            index = (a, b, c)
            break
    if first is None or not index:
        return
    a, b, c = index
    if c - a > 64 * 1024**2:
        raise InputError('视频索引过大，请先转成适合网页播放的 MP4。')
    def shift(left, right, path):
        for tag, _, content, end in atoms(data, left, right):
            if path and tag == path[0]:
                shift(content, end, path[1:])
            elif not path and tag in (b'stco', b'co64') and end - content >= 8:
                fmt = '>I' if tag == b'stco' else '>Q'
                stride = struct.calcsize(fmt)
                count = struct.unpack_from('>I', data, content + 4)[0]
                pos = content + 8
                if pos + count * stride > end:
                    raise InputError('视频索引不完整。')
                for off in range(pos, pos + count * stride, stride):
                    old = struct.unpack_from(fmt, data, off)[0]
                    if first <= old < a:
                        struct.pack_into(fmt, data, off, old + c - a)
    shift(b, c, [b'trak', b'mdia', b'minf', b'stbl'])
    index_bytes = data[a:c]
    view = memoryview(data)
    view[first + c - a:c] = view[first:a]
    view[first:first + c - a] = index_bytes


def decode(binary, data):
    fast_start(data)
    # No local path, URL, network protocol or playlist supplied by the caller.
    command = [binary, '-nostdin', '-v', 'error', '-threads', '2',
               '-protocol_whitelist', 'pipe', '-format_whitelist',
               'mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,mp3,wav,flac,ogg,aac',
               '-i', 'pipe:0', '-map', '0:a:0', '-vn', '-sn', '-dn',
               '-af', 'aresample=async=1000:first_pts=0', '-ar', '16000', '-ac', '1',
               '-t', str(MAX_TIME + 1), '-f', 's16le', 'pipe:1']
    result = subprocess.run(command, input=data, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                            timeout=210, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    if result.returncode or len(result.stdout) < 6400:
        raise InputError('未读取到有效音轨，请使用含人声的 MP4、MOV、WebM 或 WAV。')
    if len(result.stdout) > MAX_TIME * 32000:
        raise InputError('这段音频超过 30 分钟，请分段识别或导入字幕。')
    return result.stdout


class Recognizer:
    def __init__(self, model):
        import numpy as np
        import onnxruntime as ort
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = min(4, os.cpu_count() or 1)
        opts.log_severity_level = 4
        self.session = ort.InferenceSession(str(model / 'model.int8.onnx'), sess_options=opts,
                                            providers=['CPUExecutionProvider'])
        md = self.session.get_modelmeta().custom_metadata_map
        if md.get('model_type') != 'sense_voice_ctc' or md.get('lfr_window_shift') != '6':
            raise InputError('模型不兼容，请指定 SenseVoiceSmall 的 CTC ONNX 版本。')
        self.tokens = {}
        for row in (model / 'tokens.txt').read_text(encoding='utf-8-sig').splitlines():
            if row:
                token, number = row.rsplit(' ', 1)
                self.tokens[int(number)] = token
        if len(self.tokens) != int(md['vocab_size']):
            raise InputError('模型与词表不匹配，请使用同一版本。')
        self.mean = np.fromstring(md['neg_mean'], sep=',', dtype='float32')
        self.inv = np.fromstring(md['inv_stddev'], sep=',', dtype='float32')
        self.lang = int(md['lang_zh'])
        self.norm = int(md['without_itn'])
        self.normalize = md.get('normalize_samples') == '1'
        self.window = np.hanning(400) ** .85
        def mel(x):
            return 1127 * np.log1p(x / 700)
        freq = mel(np.fft.rfftfreq(512, d=1 / 16000))
        bins = np.linspace(mel(20), mel(8000), 82)
        self.filters = np.maximum(1 - abs(freq[:, None] - bins[None, 1:-1]) / (bins[1] - bins[0]), 0)

    def window_tokens(self, audio):
        import numpy as np
        sliding = np.lib.stride_tricks.sliding_window_view
        x = sliding(audio.astype('float32'), 400)[::160].copy()
        if self.normalize:
            x /= 32768
        x -= x.mean(axis=1, keepdims=True)
        x[:, 1:] -= .97 * x[:, :-1]
        x[:, 0] *= .03
        spectrum = abs(np.fft.rfft(x * self.window, n=512, axis=1)) ** 2
        mel = np.log(np.maximum(1.2e-7, spectrum @ self.filters))
        stack = sliding(np.pad(mel, ((3, 3), (0, 0)), mode='edge'), 7, axis=0)[::6]
        features = ((stack.transpose(0, 2, 1).reshape(-1, 560) + self.mean) * self.inv).astype('float32')
        def number(n):
            return np.array([n], dtype=np.int32)
        inputs = dict(x=features[None], x_length=number(len(features)),
                      language=number(self.lang), text_norm=number(self.norm))
        ids = self.session.run(None, inputs)[0][0].argmax(axis=1)
        for i in range(4, len(ids)):
            if ids[i] and ids[i] != ids[i-1]:
                token = self.tokens.get(int(ids[i]), '')
                if token and not token.startswith('<'):
                    yield (i - 4) * 960, token

    def transcribe(self, pcm):
        import numpy as np
        audio = np.frombuffer(pcm, dtype='<i2')
        # 18 second cores with 4.2 seconds of context keep long clips bounded.
        step = 300 * 960
        margin = 70 * 960
        pieces = []
        for core in range(0, len(audio), step):
            left, right = max(0, core - margin), min(len(audio), core + step + margin)
            window = audio[left:right]
            if np.max(np.abs(window.astype('int32'))) < 75:
                continue
            for offset, text in self.window_tokens(window):
                sample = left + offset
                if core <= sample < core + step and sample < len(audio):
                    pieces.append((sample/16000, text))
        return make_cues(pieces, len(audio) / 16000)


def caption_breaks(words):
    """Balance reading lengths against speech pauses and short Chinese phrases."""
    count = len(words)
    scores = [0.] + [float('-inf')] * count
    prev = [0] * (count + 1)
    hard = 0
    for stop in range(1, count + 1):
        last = words[stop - 1]
        gap = words[stop]['start'] - last['start'] if stop < count else 0
        left = ''.join(t['text'] for t in words[max(0, stop-4):stop])
        right = ''.join(t['text'] for t in words[stop:stop+4])
        boundary = max(0, min(4, (gap - .21)*12))
        if right.startswith(('因为', '所以', '如果', '但是', '大家', '然后', '现在', '近期',
                             '接下来', '可以', '也可以', '也就是说', '我们会', '这个是',
                             '这个就', '比如', '基本上', '第一', '第二', '第三', '最后', '首先')):
            boundary += 3.4
        elif right.startswith(('我们', '你们', '他们')):
            boundary += 2.7
        elif right.startswith(('我', '你', '这', '那', '把', '又', '给', '让', '而', '还', '请')):
            boundary += .8
        if left.endswith(('呢', '吧', '啊', '吗', '了', '啦', '。', '！', '？')):
            boundary += 1.1
        if (left.endswith(('我', '你', '个', '有', '一些', '在', '是', '这个', '那个', '让',
                           '把', '和', '给', '因为', '所以', '如果', '大家', '可以', '更',
                           '很', '就', '他们', '如何', '还', '会', '一', '来', '没', '没有', '也'))
                or right.startswith(('着', '了', '的', '呢', '个', '们', '吗', '么', '到', '吧'))):
            boundary -= 4.5
        if left.endswith('的') and right and not right.startswith(('我', '你', '那', '这', '所以', '如果', '也')):
            boundary -= 2.5
        if left.endswith(('找一下', '告诉', '给')) and right.startswith(('我们', '你们', '他们')):
            boundary -= 4.5
        if re.search('[0-9一二三四五六七八九十两百千万][到至]?$', left) and re.match('[0-9一二三四五六七八九十两百千万年月日个元秒分时]', right):
            boundary -= 5
        if stop == count or gap >= .74 or left.endswith(('。', '！', '？')):
            boundary = 0
        size = 0
        for j in range(stop-1, hard-1, -1):
            size += len(words[j]['text'])
            seconds = last['end'] - words[j]['start']
            if j < stop-1 and (size > 16 or seconds > 5.15):
                break
            value = scores[j] + boundary - 1.9 - .065*(size-10)**2 - max(0, 1.1-seconds)*5
            if value > scores[stop]:
                prev[stop] = j
                scores[stop] = value
        if gap >= .74 or left.endswith(('。', '！', '？')):
            hard = stop
    result = set()
    while count:
        result.add(count)
        count = prev[count]
    return result


def make_cues(pieces, duration):
    words = []
    separate = False
    for when, raw in pieces:
        text = raw.replace('▁', '').strip()
        boundary = separate or raw.startswith('▁')
        separate = not text
        if not text:
            continue
        if words and re.fullmatch(r"[A-Za-z']+", text) and re.fullmatch(r"[A-Za-z']+", words[-1]['text']):
            if not boundary and when - words[-1]['start'] < .8:
                words[-1]['text'] += text
                continue
        if words and words[-1]['text'] == text and when - words[-1]['start'] < .1:
            continue
        start = round(when, 3)
        if start >= duration - .01:
            continue
        words.append(dict(text=text, start=start))
    for i, w in enumerate(words):
        following = words[i+1]['start'] if i+1 < len(words) else duration
        w['end'] = round(min(following, w['start'] + min(.65, .32 + .04 * len(w['text']))), 3)
    boundaries = caption_breaks(words)
    cues = []
    group = []
    for i, w in enumerate(words):
        following = words[i+1]['start'] if i+1 < len(words) else duration
        group.append(w)
        if i + 1 in boundaries:
            line = ''
            for g in group:
                if re.search('[a-zA-Z]$', line) and re.match('[a-zA-Z]', g['text']):
                    line += ' '
                line += g['text']
            cues.append(dict(start=group[0]['start'], end=round(min(following, w['end']+.12), 3),
                             text=line, words=group))
            group = []
    if not cues:
        raise InputError('没有识别到清晰的人声，可改用字幕文件。')
    return cues


class LocalHandler(BaseHTTPRequestHandler):
    server_version = 'MagicStudio/4'
    sys_version = ''

    def log_message(self, *args):
        pass

    def send_data(self, code, size, mime):
        self.send_response(code)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(size))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cross-Origin-Resource-Policy', 'same-origin')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Referrer-Policy', 'same-origin')
        self.end_headers()

    def reply(self, code, **obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf8')
        self.send_data(code, len(body), 'application/json; charset=utf-8')
        self.wfile.write(body)

    def allowed(self, sensitive=False):
        host = self.server.address
        origin = 'http://' + host
        if self.headers.get_all('Host') != [host]:
            return False
        if self.headers.get_all('Origin') not in (None, [origin]):
            return False
        site = self.headers.get('Sec-Fetch-Site')
        if sensitive:
            return (site == 'same-origin' or self.headers.get('Origin') == origin) and site in (None, 'same-origin')
        return site in (None, 'same-origin', 'none')

    def do_GET(self):
        path = self.path.partition('?')[0]
        if not self.allowed(sensitive=path == '/api/project'):
            return self.reply(403, error='请从本机工作台访问。')
        if path == '/api/status':
            return self.reply(200, ready=bool(self.server.binary), message=self.server.message,
                              project=self.server.project is not None)
        if path == '/api/project' and self.server.project:
            f = self.server.project
        else:
            if path == '/':
                path = '/studio.html'
            if not path.startswith('/') or path[1:] not in STATIC:
                return self.reply(404, error='未找到该资源。')
            f = ROOT / path[1:]
        if not f.is_file() or f.is_symlink():
            return self.reply(404, error='未找到该资源。')
        with f.open('rb') as fd:
            self.send_data(200, os.fstat(fd.fileno()).st_size, TYPES.get(f.suffix, 'application/octet-stream'))
            shutil.copyfileobj(fd, self.wfile, 256*1024)

    def do_POST(self):
        if self.path != '/api/transcribe':
            return self.reply(404, error='未找到该服务。')
        if not self.allowed(True) or not self.headers.get('Origin'):
            return self.reply(403, error='仅允许本机工作台识别。')
        if not self.server.binary:
            return self.reply(503, error=self.server.message)
        sizes = self.headers.get_all('Content-Length') or []
        if 'Transfer-Encoding' in self.headers or len(sizes) != 1 or not re.fullmatch('[0-9]{1,12}', sizes[0]):
            return self.reply(400, error='请直接选择本机视频。')
        size = int(sizes[0])
        if not 1 <= size <= MAX_BYTES:
            return self.reply(413, error='本机识别单次支持 1 GB 以内的媒体。')
        if not BUSY.acquire(blocking=False):
            return self.reply(409, error='上一段音频仍在识别，请稍后重试。')
        try:
            self.connection.settimeout(180)
            raw = bytearray(size)
            if self.rfile.readinto(raw) != size:
                return self.reply(400, error='读取视频中断，请重新选择。')
            pcm = decode(self.server.binary, raw)
            del raw
            if self.server.recognizer is None:
                self.server.recognizer = Recognizer(self.server.model)
            cues = self.server.recognizer.transcribe(pcm)
            self.reply(200, cues=cues)
        except InputError as exc:
            self.reply(422, error=str(exc))
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass
        except (TimeoutError, subprocess.TimeoutExpired):
            self.reply(408, error='处理超时，请先截取较短的一段。')
        except Exception:
            self.reply(422, error='本机识别失败，请检查模型、FFmpeg 和媒体格式，或导入已有字幕。')
        finally:
            BUSY.release()


def main():
    parser = argparse.ArgumentParser(description='Magic 动效仓库本机工作台')
    parser.add_argument('--port', type=int, default=8765)
    parser.add_argument('--no-browser', action='store_true')
    parser.add_argument('--project', type=Path)
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error('端口必须在 0 到 65535 之间。')
    if args.project and (args.project.suffix.lower() != '.magic' or args.project.is_symlink()
                         or not args.project.is_file()):
        parser.error('请指定一个现有的 .magic 项目文件。')
    try:
        server = ThreadingHTTPServer(('127.0.0.1', args.port), LocalHandler)
    except OSError:
        server = ThreadingHTTPServer(('127.0.0.1', 0), LocalHandler)
    with server:
        server.binary, server.model, server.message = discover()
        server.recognizer = None
        server.project = args.project.resolve() if args.project else None
        server.address = '127.0.0.1:' + str(server.server_port)
        url = 'http://' + server.address + '/studio.html'
        print(url, flush=True)
        print(server.message, '关闭此窗口即可停止服务。', flush=True)
        if not args.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
