import type { Language } from '../types/studio'

export function tr(lang: Language, zh: string, en: string): string {
  return lang === 'en' ? en : zh
}

const SHARD_DESC_EXACT: Record<string, string> = {
  '3D 视频 VAE BF16 (9.7 GB)': '3D Video VAE BF16 (9.7 GB)',
  '32kHz 立体声 VAE BF16 (0.6 GB)': '32kHz Stereo Audio VAE BF16 (0.6 GB)',
  'Unsloth UD-Q4_K_M 主模型 (16.5 GB)': 'Unsloth UD-Q4_K_M Main Weights (16.5 GB)',
  '多模态视觉投影器 (0.93 GB)': 'Multimodal Vision Projector (0.93 GB)',
  'Unsloth MTP 多词元投机解码头 (1.31 GB)': 'Unsloth MTP Speculative Head (1.31 GB)',
  '图像 VAE': 'Image VAE',
}

const SHARD_DESC_PREFIXES: Array<[string, string]> = [
  ['DiT 音视频主干 BF16 ', 'DiT A/V Backbone BF16 '],
  ['多模态编码器 BF16 ', 'Multimodal Encoder BF16 '],
  ['权重分片 ', 'Weight Shard '],
  ['编码器 ', 'Text Encoder '],
]

export function localizeShardDesc(lang: Language, desc?: string | null, descEn?: string | null): string {
  if (!desc) return ''
  if (lang !== 'en') return desc
  if (descEn) return descEn
  if (SHARD_DESC_EXACT[desc]) return SHARD_DESC_EXACT[desc]
  for (const [zhP, enP] of SHARD_DESC_PREFIXES) {
    if (desc.startsWith(zhP)) return enP + desc.slice(zhP.length)
  }
  return desc
}

const SERVER_EXACT_MAP: Record<string, string> = {
  '尚未连接云端 GPU': 'Cloud GPU Not Connected',
  '云端 ComfyUI 尚未启动': 'Cloud ComfyUI not started',
  'Google Drive 自动软链持久化': 'Google Drive Auto-Symlink Persistence',
  'Google Drive 实时软链挂载': 'Google Drive Live Symlink Mounted',
  'Google Drive 云盘自动持久化': 'Google Drive Cloud Auto-Persistence',
  '实例本地高速存储': 'Instance Local High-Speed Storage',
  '尚未启动（支持一键拉起 ComfyUI + Google Drive 自动软链持久化）':
    'Not started (1-click ComfyUI + Google Drive symlink persistence)',
  'ComfyUI 已停止（节点、模型与工作流已持久化保存至 Google Drive）':
    'ComfyUI stopped (nodes, models & workflows persisted to Google Drive)',
  '正在初始化 ComfyUI 环境与 Google Drive 持久化目录...':
    'Initializing ComfyUI environment & Google Drive persistence directories...',
  '正在释放现有常驻模型显存，为 ComfyUI 腾出完整 96GB 空间...':
    'Releasing co-resident VRAM models to free full 96GB for ComfyUI...',
  '正在拉起 ComfyUI 节点推理引擎 (端口 8188)...': 'Starting ComfyUI node engine (port 8188)...',
  'ComfyUI 内核已就绪，正在建立 Cloudflare 高速全屏画布隧道...':
    'ComfyUI engine ready, opening Cloudflare fullscreen canvas tunnel...',
  '正在检查账号下已有的 Colab 实例...': 'Checking existing Colab runtimes on your account...',
  '正在上传最新多模型开源服务端代码 (app.py)...': 'Uploading multi-model server engine (app.py)...',
  '正在云端配置 Google Drive 持久化、多模型引擎并启动隧道 (约需 40~90 秒)...':
    'Configuring Google Drive persistence, engines & tunnel (~40-90s)...',
  '已释放全部云端实例': 'All cloud runtimes released',
  '已释放全部云端实例。': 'All cloud runtimes released.',
}

const SERVER_REGEX_RULES: Array<[RegExp, (m: RegExpExecArray) => string]> = [
  [/^已无缝接管在线 ComfyUI 画布（(.+?)）$/, (m) => `Reconnected to active ComfyUI canvas (${localizeServerText('en', m[1])})`],
  [/^ComfyUI 进程已退出 \(code=([^)]+)\)，可点击重新启动$/, (m) => `ComfyUI process exited (code=${m[1]}). Click to restart.`],
  [/^正在 8 线程极速下载 (.+?) 至 (.+?)\.\.\.$/, (m) => `8-thread downloading ${m[1]} to ${m[2]}...`],
  [/^正在准备配齐「(.+?)」（共 (\d+) 个官方权重）\.\.\.$/, (m) => `Preparing workflow pack "${m[1]}" (${m[2]} official weights)...`],
  [/^正在向 Google Colab 申请分配 (.+?) 实例\.\.\.$/, (m) => `Requesting Google Colab ${m[1]} runtime...`],
  [/^成功分配 (.+?) 云端虚拟机！正在等待容器内核就绪\.\.\.$/, (m) => `Allocated ${m[1]} cloud VM! Waiting for kernel startup...`],
  [/^\[(\d+\/\d+)\] (.+?) 已就绪 \((.+?)\)，跳过下载$/, (m) => `[${m[1]}] ${m[2]} ready (${m[3]}), skipping`],
  [/^\[(\d+\/\d+)\] 正在 8 线程并发下载 (.+?) \((.+?)\)\.\.\.$/, (m) => `[${m[1]}] 8-thread downloading ${m[2]} (${localizeShardDesc('en', m[3])})...`],
]

export function localizeServerText(lang: Language, text: string): string {
  if (!text || lang !== 'en') return text
  const s = text.trim()
  if (SERVER_EXACT_MAP[s]) return SERVER_EXACT_MAP[s]
  for (const [re, fn] of SERVER_REGEX_RULES) {
    const m = re.exec(s)
    if (m) return fn(m)
  }
  return s
}

export function stripEmoji(text: string): string {
  if (!text) return ''
  return text
    .replace(/[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{20E3}]+/gu, '')
    .replace(/ {2,}/g, ' ')
    .trim()
}

export function maskUrlDisplay(text: string, maskEnabled: boolean): string {
  if (!maskEnabled || !text) return text
  return text
    .replace(/https?:\/\/[a-zA-Z0-9.-]+\.gradio\.live/g, 'https://••••••••••••.gradio.live')
    .replace(/https?:\/\/[a-zA-Z0-9.-]+\.trycloudflare\.com/g, 'https://••••••••••••.trycloudflare.com')
}

export function maskEmailDisplay(email: string, maskEnabled: boolean): string {
  if (!email) return ''
  if (!maskEnabled || !email.includes('@')) return email
  const [local, domain] = email.split('@', 2)
  const prefix = local.length >= 2 ? local.slice(0, 2) : local.slice(0, 1)
  return `${prefix}•••@${domain}`
}

export function snapVideoFrames(val: number): number {
  const snapped = Math.round((val - 5) / 17) * 17 + 5
  return Math.max(90, Math.min(362, snapped))
}

export function formatDuration(lang: Language, sec: number, compact = false): string {
  const s = Math.max(0, sec)
  if (s < 60) {
    return compact || lang === 'en' ? `${s.toFixed(1)}s` : `${s.toFixed(1)} 秒`
  }
  const mins = Math.floor(s / 60)
  const rem = s - mins * 60
  if (compact) return `${mins}m${rem.toFixed(0)}s`
  return lang === 'en' ? `${mins}m ${rem.toFixed(1)}s` : `${mins}分${rem.toFixed(1)}秒`
}

export function formatUptime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const rem = s % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function fileToBase64(file: File): Promise<{ dataUrl: string; rawBase64: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result || '')
      const comma = dataUrl.indexOf(',')
      const rawBase64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
      resolve({ dataUrl, rawBase64 })
    }
    reader.onerror = () => reject(reader.error || new Error('Failed to read file'))
    reader.readAsDataURL(file)
  })
}
