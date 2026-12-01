import type {
  ComfyPresetPackItem,
  GPUChoice,
  Language,
  ModelFileItem,
  ModelModality,
  OpenModelSpec,
  PresetTemplate,
  ResolutionOption,
  TaskModeItem,
} from '../types/studio'
import { localizeServerText, tr } from '../utils/i18n'

export const OPEN_MODEL_CATALOG: OpenModelSpec[] = [
  {
    id: 'minimax_h3',
    nameZh: 'MiniMax-H3 (33B)',
    nameEn: 'MiniMax-H3 (33B)',
    repoId: 'MiniMaxAI/MiniMax-H3',
    badgeZh: 'BF16 原生 · 134 GB',
    badgeEn: 'Native BF16 · 134 GB',
    summaryZh: '全模态 BF16 原生满血精度同步生成高清视频与 32kHz 立体声音效、人声对白及配乐',
    summaryEn: 'Full-modality native BF16 generation of HD video with synced 32kHz stereo SFX, dialogue & music',
    approxSizeGb: 134.1,
    modality: 'video_audio',
    defaultSteps: 35,
    modes: [
      {
        id: 't2va',
        titleZh: '文生音视频',
        titleEn: 'Text to Video+Audio',
        subtitleZh: '输入镜头与声音描述，同步生成视频与立体声音轨',
        subtitleEn: 'Describe visuals and sound to generate video with synced stereo audio',
      },
      {
        id: 'fl2va',
        titleZh: '首尾帧生视频',
        titleEn: 'First/Last Frame to Video',
        subtitleZh: '上传首帧或尾帧参考图，精准控制起止画面与运镜过渡',
        subtitleEn: 'Upload start/end reference frames for precise composition & camera transitions',
      },
    ],
    defaultFiles: [
      ...Array.from({ length: 13 }, (_, idx) => ({
        name: `FL2VA/transformer/model-${String(idx + 1).padStart(5, '0')}-of-00013.safetensors`,
        desc: `DiT 音视频主干 BF16 ${idx + 1}/13`,
        descEn: `DiT A/V Backbone BF16 ${idx + 1}/13`,
        exists: false,
        size_gb: 0,
      })),
      ...Array.from({ length: 14 }, (_, idx) => ({
        name: `FL2VA/text_encoder/model-${String(idx + 1).padStart(5, '0')}-of-00014.safetensors`,
        desc: `多模态编码器 BF16 ${idx + 1}/14`,
        descEn: `Multimodal Encoder BF16 ${idx + 1}/14`,
        exists: false,
        size_gb: 0,
      })),
      {
        name: 'FL2VA/video_vae/source/model.safetensors',
        desc: '3D 视频 VAE BF16 (9.7 GB)',
        descEn: '3D Video VAE BF16 (9.7 GB)',
        exists: false,
        size_gb: 0,
      },
      {
        name: 'FL2VA/audio_vae/model.safetensors',
        desc: '32kHz 立体声 VAE BF16 (0.6 GB)',
        descEn: '32kHz Stereo Audio VAE BF16 (0.6 GB)',
        exists: false,
        size_gb: 0,
      },
    ],
  },
  {
    id: 'comfyui_studio',
    nameZh: 'ComfyUI 节点工作台',
    nameEn: 'ComfyUI Node Studio',
    repoId: 'comfyanonymous/ComfyUI',
    badgeZh: '节点视频创作 · 云盘软链持久化',
    badgeEn: 'Node Workflows · Drive Symlink',
    summaryZh: '一键拉起云端 ComfyUI + Manager 全屏节点画布，自定义节点、视频权重与工作流自动软链持久化至 Google Drive',
    summaryEn: 'One-click cloud ComfyUI + Manager fullscreen node canvas with auto Google Drive symlink persistence',
    approxSizeGb: 0,
    modality: 'comfyui',
    defaultSteps: 25,
    modes: [
      {
        id: 'comfy_canvas',
        titleZh: '全屏节点画布',
        titleEn: 'Fullscreen Node Canvas',
        subtitleZh: '一键部署并跳转浏览器全屏节点画布，复用 G4 保活、折线监控与自动休眠',
        subtitleEn: 'Deploy & open fullscreen node canvas in browser with G4 keepalive, telemetry & auto-sleep',
      },
      {
        id: 'comfy_assets',
        titleZh: '极速下权重与回传成片',
        titleEn: 'Fast Weight DL & Output Pull',
        subtitleZh: '8 线程极速下载视频模型至云盘 models 目录，并将 output 成片一键回传本机',
        subtitleEn: '8-thread high-speed model download to Drive and 1-click output media sync to local gallery',
      },
    ],
    defaultFiles: [],
  },
  {
    id: 'qwen38_27b_gguf',
    nameZh: 'Qwen3.8-27B-GGUF',
    nameEn: 'Qwen3.8-27B-GGUF',
    repoId: 'unsloth/Qwen3.8-27B-GGUF',
    badgeZh: 'UD-Q4_K_M + MTP · 18.7 GB',
    badgeEn: 'UD-Q4_K_M + MTP · 18.7 GB',
    summaryZh: 'Unsloth 动态 4-bit 量化 + 原生 MTP 多词元投机解码加速，支持最高 256K 上下文与多模态视觉理解',
    summaryEn: 'Unsloth dynamic 4-bit quantization + native MTP speculative decoding (~100 tok/s), up to 256K context & vision',
    approxSizeGb: 18.7,
    modality: 'llm_vlm',
    defaultSteps: 20,
    modes: [
      {
        id: 'chat',
        titleZh: '深度推理对话',
        titleEn: 'Deep Reasoning Chat',
        subtitleZh: 'UD-Q4_K_M + MTP 投机解码极速推理，支持长思维链、代码架构与超长上下文分析',
        subtitleEn: 'Ultra-fast UD-Q4_K_M + MTP speculative decoding for CoT reasoning, coding & long-context analysis',
      },
      {
        id: 'vlm',
        titleZh: '图像视觉理解',
        titleEn: 'Vision Understanding',
        subtitleZh: '内置 mmproj-F16 视觉投影器，支持图片解析、OCR 与生图/生视频提示词反推',
        subtitleEn: 'Built-in mmproj-F16 vision projector for image analysis, OCR & prompt reverse-engineering',
      },
      {
        id: 'api',
        titleZh: 'API 协议网关',
        titleEn: 'API Protocol Gateway',
        subtitleZh: '提供 OpenAI (/v1) 与 Anthropic (/v1/messages) 双协议公网接口',
        subtitleEn: 'Dual-protocol public gateway supporting OpenAI (/v1) & Anthropic (/v1/messages)',
      },
    ],
    defaultFiles: [
      { name: 'Qwen3.8-27B-UD-Q4_K_M.gguf', desc: 'Unsloth UD-Q4_K_M 主模型 (16.5 GB)', descEn: 'Unsloth UD-Q4_K_M Main Weights (16.5 GB)', exists: false, size_gb: 0 },
      { name: 'mmproj-F16.gguf', desc: '多模态视觉投影器 (0.93 GB)', descEn: 'Multimodal Vision Projector (0.93 GB)', exists: false, size_gb: 0 },
      { name: 'MTP/mtp-Qwen3.8-27B-Q4_0.gguf', desc: 'Unsloth MTP 多词元投机解码头 (1.31 GB)', descEn: 'Unsloth MTP Speculative Head (1.31 GB)', exists: false, size_gb: 0 },
    ],
  },
  {
    id: 'qwen38_27b',
    nameZh: 'Qwen3.8-27B',
    nameEn: 'Qwen3.8-27B',
    repoId: 'Qwen/Qwen3.8-27B',
    badgeZh: 'BF16 原生 · 51.8 GB',
    badgeEn: 'Native BF16 · 51.8 GB',
    summaryZh: 'Hugging Face 榜首开源多模态大模型（BF16 原生满血精度，支持最高 256K 上下文，需大显存实例）',
    summaryEn: 'Top open-source multimodal LLM in full native BF16 precision with up to 256K context (high-VRAM GPU)',
    approxSizeGb: 51.8,
    modality: 'llm_vlm',
    defaultSteps: 20,
    modes: [
      {
        id: 'chat',
        titleZh: '深度推理对话',
        titleEn: 'Deep Reasoning Chat',
        subtitleZh: '支持长思维链推理、代码架构、复杂逻辑与分镜脚本创作',
        subtitleEn: 'Long chain-of-thought reasoning, architecture design, logic & storyboard writing',
      },
      {
        id: 'vlm',
        titleZh: '图像视觉理解',
        titleEn: 'Vision Understanding',
        subtitleZh: '拖入图片进行画面解析、OCR 识别或反推专业生图/生视频提示词',
        subtitleEn: 'Drop images for scene analysis, OCR, or reverse-engineering image/video prompts',
      },
      {
        id: 'api',
        titleZh: 'API 协议网关',
        titleEn: 'API Protocol Gateway',
        subtitleZh: '提供 OpenAI (/v1) 与 Anthropic (/v1/messages) 双协议公网接口',
        subtitleEn: 'Dual-protocol public gateway supporting OpenAI (/v1) & Anthropic (/v1/messages)',
      },
    ],
    defaultFiles: Array.from({ length: 18 }, (_, idx) => ({
      name: `model-${String(idx + 1).padStart(5, '0')}-of-00018.safetensors`,
      desc: `权重分片 ${idx + 1}/18`,
      descEn: `Weight Shard ${idx + 1}/18`,
      exists: false,
      size_gb: 0,
    })),
  },
  {
    id: 'qwen_image_21',
    nameZh: 'Qwen-Image-2.1',
    nameEn: 'Qwen-Image-2.1',
    repoId: 'Qwen/Qwen-Image-2.1',
    badgeZh: '文生图与修图 · 30.9 GB',
    badgeEn: 'T2I & Image Edit · 30.9 GB',
    summaryZh: '通义千问新一代旗舰图像生成与自然语言多图指令编辑模型',
    summaryEn: 'Flagship Qwen text-to-image generation and natural-language multi-image editing model',
    approxSizeGb: 30.9,
    modality: 'image',
    defaultSteps: 40,
    modes: [
      {
        id: 't2i',
        titleZh: '高清文生图',
        titleEn: 'HD Text to Image',
        subtitleZh: '复杂构图、精准中英文排版与高质感摄影/插画生成',
        subtitleEn: 'Complex composition, accurate bilingual typography & studio-grade photography/illustration',
      },
      {
        id: 'i2i_edit',
        titleZh: '多图指令修图',
        titleEn: 'Multi-Image Instruction Edit',
        subtitleZh: '上传 1~2 张原图，用自然语言指令改局部、换背景或融合主体',
        subtitleEn: 'Upload 1-2 reference images to edit regions, swap backgrounds, or fuse subjects via natural language',
      },
    ],
    defaultFiles: [
      { name: 'transformer/diffusion_pytorch_model-00001-of-00002.safetensors', desc: 'DiT 1/2', descEn: 'DiT 1/2', exists: false, size_gb: 0 },
      { name: 'transformer/diffusion_pytorch_model-00002-of-00002.safetensors', desc: 'DiT 2/2', descEn: 'DiT 2/2', exists: false, size_gb: 0 },
      { name: 'text_encoder/model-00001-of-00004.safetensors', desc: '编码器 1/4', descEn: 'Text Encoder 1/4', exists: false, size_gb: 0 },
      { name: 'text_encoder/model-00002-of-00004.safetensors', desc: '编码器 2/4', descEn: 'Text Encoder 2/4', exists: false, size_gb: 0 },
      { name: 'text_encoder/model-00003-of-00004.safetensors', desc: '编码器 3/4', descEn: 'Text Encoder 3/4', exists: false, size_gb: 0 },
      { name: 'text_encoder/model-00004-of-00004.safetensors', desc: '编码器 4/4', descEn: 'Text Encoder 4/4', exists: false, size_gb: 0 },
      { name: 'vae/diffusion_pytorch_model.safetensors', desc: '图像 VAE', descEn: 'Image VAE', exists: false, size_gb: 0 },
    ],
  },
  {
    id: 'z_image_turbo',
    nameZh: 'Z-Image-Turbo',
    nameEn: 'Z-Image-Turbo',
    repoId: 'Tongyi-MAI/Z-Image-Turbo',
    badgeZh: '8步极速生图 · 30.6 GB',
    badgeEn: '8-Step Turbo T2I · 30.6 GB',
    summaryZh: 'Hugging Face 高人气 8 步蒸馏极速写实摄影与中英文海报生图模型',
    summaryEn: 'Popular 8-step distilled photorealistic & bilingual poster image generation model',
    approxSizeGb: 30.6,
    modality: 'image',
    defaultSteps: 8,
    modes: [
      {
        id: 't2i',
        titleZh: '8 步极速文生图',
        titleEn: '8-Step Turbo T2I',
        subtitleZh: '仅需 8 步采样，秒级输出商业级人像摄影与中英文排版画面',
        subtitleEn: 'Commercial-grade portraits & bilingual poster typography in just 8 sampling steps',
      },
      {
        id: 'i2i_edit',
        titleZh: '图生图风格重绘',
        titleEn: 'Image-to-Image Restyle',
        subtitleZh: '上传参考底图并调节重绘幅度，保留构图生成全新细节',
        subtitleEn: 'Upload a reference image and adjust denoising strength to restyle while preserving composition',
      },
    ],
    defaultFiles: [
      { name: 'transformer/diffusion_pytorch_model-00001-of-00003.safetensors', desc: 'DiT 1/3', descEn: 'DiT 1/3', exists: false, size_gb: 0 },
      { name: 'transformer/diffusion_pytorch_model-00002-of-00003.safetensors', desc: 'DiT 2/3', descEn: 'DiT 2/3', exists: false, size_gb: 0 },
      { name: 'transformer/diffusion_pytorch_model-00003-of-00003.safetensors', desc: 'DiT 3/3', descEn: 'DiT 3/3', exists: false, size_gb: 0 },
      { name: 'text_encoder/model-00001-of-00003.safetensors', desc: '编码器 1/3', descEn: 'Text Encoder 1/3', exists: false, size_gb: 0 },
      { name: 'text_encoder/model-00002-of-00003.safetensors', desc: '编码器 2/3', descEn: 'Text Encoder 2/3', exists: false, size_gb: 0 },
      { name: 'text_encoder/model-00003-of-00003.safetensors', desc: '编码器 3/3', descEn: 'Text Encoder 3/3', exists: false, size_gb: 0 },
      { name: 'vae/diffusion_pytorch_model.safetensors', desc: '图像 VAE', descEn: 'Image VAE', exists: false, size_gb: 0 },
    ],
  },
]

export function customDictToModelSpec(d: Record<string, unknown>): OpenModelSpec {
  const modRaw = String(d.modality || 'llm_vlm')
  let modality: ModelModality = 'llm_vlm'
  let defaultSteps = 20
  let modes: TaskModeItem[] = [
    {
      id: 'chat',
      titleZh: '深度推理对话',
      titleEn: 'Deep Reasoning Chat',
      subtitleZh: '自定义 HuggingFace 模型对话、长思维链推理与代码创作',
      subtitleEn: 'Custom HuggingFace model chat, CoT reasoning & coding',
    },
    {
      id: 'vlm',
      titleZh: '图像视觉理解',
      titleEn: 'Vision Understanding',
      subtitleZh: '拖入图片进行画面解析、OCR 识别或反推提示词',
      subtitleEn: 'Drop images for scene analysis, OCR, or prompt reverse-engineering',
    },
    {
      id: 'api',
      titleZh: 'API 协议网关',
      titleEn: 'API Protocol Gateway',
      subtitleZh: '提供 OpenAI (/v1) 与 Anthropic (/v1/messages) 双协议公网接口',
      subtitleEn: 'Public dual-protocol gateway compatible with OpenAI (/v1) & Anthropic (/v1/messages)',
    },
  ]

  if (modRaw === 'video_audio') {
    modality = 'video_audio'
    defaultSteps = 35
    modes = [
      {
        id: 't2va',
        titleZh: '文生音视频',
        titleEn: 'Text to Video+Audio',
        subtitleZh: '输入镜头与声音描述，同步生成视频与立体声音轨',
        subtitleEn: 'Describe visuals and sound to generate video with synced stereo audio',
      },
      {
        id: 'fl2va',
        titleZh: '首尾帧生视频',
        titleEn: 'First/Last Frame to Video',
        subtitleZh: '上传首帧或尾帧参考图，精准控制起止画面与运镜过渡',
        subtitleEn: 'Upload start/end reference frames for precise composition & camera transitions',
      },
    ]
  } else if (modRaw === 'image') {
    modality = 'image'
    defaultSteps = 20
    modes = [
      {
        id: 't2i',
        titleZh: '高清文生图',
        titleEn: 'HD Text-to-Image',
        subtitleZh: '自定义 HuggingFace 图像生成管线',
        subtitleEn: 'Custom HuggingFace image generation pipeline',
      },
      {
        id: 'i2i_edit',
        titleZh: '图生图风格重绘',
        titleEn: 'Image-to-Image Restyle',
        subtitleZh: '上传参考底图并调节重绘幅度，保留构图生成全新细节',
        subtitleEn: 'Upload a reference image and adjust denoising strength to restyle',
      },
    ]
  }

  const repoId = String(d.repo_id || '')
  const name = String(d.name || repoId.split('/').pop() || 'Custom Model')
  const sizeGb = Number(d.approx_size_gb || 0)
  const arch = String(d.pipeline_arch || 'gguf').toUpperCase()
  const inc = String(d.include_pattern || '')
  const badge = sizeGb > 0 ? `Custom ${arch} · ${sizeGb.toFixed(1)} GB` : `Custom HF · ${arch}`

  return {
    id: String(d.id || `custom_${Math.random().toString(36).slice(2, 10)}`),
    nameZh: name,
    nameEn: name,
    repoId,
    badgeZh: sizeGb > 0 ? `自定义 ${arch} · ${sizeGb.toFixed(1)} GB` : `自定义 HF · ${arch}`,
    badgeEn: badge,
    summaryZh: String(d.category || `自定义 HuggingFace 仓库 ${repoId}${inc ? ` (${inc})` : ''}`),
    summaryEn: `Custom HuggingFace repo ${repoId}${inc ? ` (${inc})` : ''}`,
    approxSizeGb: sizeGb,
    modality,
    defaultSteps,
    modes,
    defaultFiles: [] as ModelFileItem[],
    includePattern: inc,
    isCustom: true,
  }
}

export const VIDEO_RESOLUTIONS: ResolutionOption[] = [
  { id: 'v_832_480', labelZh: '832 × 480 (16:9 横屏标准 · 推荐)', labelEn: '832 × 480 (16:9 Landscape · Recommended)', width: 832, height: 480 },
  { id: 'v_480_832', labelZh: '480 × 832 (9:16 竖屏短视频)', labelEn: '480 × 832 (9:16 Vertical Short)', width: 480, height: 832 },
  { id: 'v_1280_720', labelZh: '1280 × 720 (16:9 720P 高清)', labelEn: '1280 × 720 (16:9 720P HD)', width: 1280, height: 720 },
  { id: 'v_720_1280', labelZh: '720 × 1280 (9:16 720P 竖屏)', labelEn: '720 × 1280 (9:16 720P Vertical)', width: 720, height: 1280 },
  { id: 'v_640_640', labelZh: '640 × 640 (1:1 方形)', labelEn: '640 × 640 (1:1 Square)', width: 640, height: 640 },
]

export const IMAGE_RESOLUTIONS: ResolutionOption[] = [
  { id: 'i_1024_1024', labelZh: '1024 × 1024 (1:1 超清方图 · 推荐)', labelEn: '1024 × 1024 (1:1 Square HD · Recommended)', width: 1024, height: 1024 },
  { id: 'i_1344_768', labelZh: '1344 × 768 (16:9 电影横幅)', labelEn: '1344 × 768 (16:9 Cinematic Wide)', width: 1344, height: 768 },
  { id: 'i_768_1344', labelZh: '768 × 1344 (9:16 竖版海报)', labelEn: '768 × 1344 (9:16 Vertical Poster)', width: 768, height: 1344 },
  { id: 'i_1536_1024', labelZh: '1536 × 1024 (3:2 单反摄影)', labelEn: '1536 × 1024 (3:2 DSLR Photo)', width: 1536, height: 1024 },
]

export const VIDEO_DURATION_PRESETS: Array<{ frames: number; label: string }> = [
  { frames: 90, label: '4s' },
  { frames: 124, label: '5s' },
  { frames: 192, label: '8s' },
  { frames: 243, label: '10s' },
  { frames: 294, label: '12s' },
  { frames: 362, label: '15s' },
]

export const GPU_CHOICES: Array<{ id: GPUChoice; label: string; vram: string }> = [
  { id: 'G4', label: 'G4 · PRO 6000', vram: '96GB VRAM · 176GB RAM' },
  { id: 'H100', label: 'H100 · 80GB', vram: '80GB HBM3' },
  { id: 'A100', label: 'A100 · 80GB', vram: '80GB HBM2e' },
  { id: 'L4', label: 'L4 · 24GB', vram: '24GB GDDR6' },
  { id: 'T4', label: 'T4 · 16GB', vram: '16GB GDDR6' },
]

export const COMFY_WEIGHT_SUBFOLDERS = [
  'diffusion_models',
  'checkpoints',
  'loras',
  'vae',
  'text_encoders',
  'clip_vision',
  'controlnet',
  'upscale_models',
  'audio_encoders',
  'gguf',
]

export const PRESET_TEMPLATES: PresetTemplate[] = [
  {
    modality: 'video_audio',
    titleZh: '[动漫] 新海诚风 · 盛夏樱花铁道口',
    titleEn: '[Anime] Makoto Shinkai · Cherry Blossom Railway Crossing',
    visualZh:
      'Masterpiece Makoto Shinkai anime style, 2D cel-shaded animation. A teenage girl in a Japanese sailor school uniform standing at a sunlit railway crossing in late spring. A green commuter train speeds past in front of her, creating a strong gust of wind that blows her long black hair and a flurry of pink cherry blossom petals across the frame. Dramatic lens flare, glowing cumulous clouds in a deep blue sky, vibrant cinematic lighting, smooth 24fps keyframe animation.',
    soundscape:
      'Metallic clacking of train wheels on railway tracks, rhythmic dinging of the railroad crossing warning bell, warm spring wind rustling through leaves, a soft gasp from the girl.',
    music: 'Emotional and nostalgic solo piano melody joined by warm acoustic guitar and soaring cinematic strings.',
  },
  {
    modality: 'video_audio',
    titleZh: '[动漫] 飞碟社风 · 苍蓝雷光剑术对决',
    titleEn: '[Anime] ufotable Sakuga · Blue Lightning Sword Duel',
    visualZh:
      'High-budget ufotable anime action sakuga, dynamic fast-paced camera tracking. A silver-haired anime swordsman in a dark haori coat dashes across a shattered stone temple under a blood-red full moon, swinging a katana wreathed in crackling blue lightning and swirling water dragon effects. Sparks and glowing embers fly toward the camera in slow-motion impact frames, intense anime shading, dramatic motion blur.',
    soundscape:
      'Sharp metallic sword unsheathing and clashing clang, roaring thunder and crackling electric arcs, heavy stone debris crumbling, fierce battle cry.',
    music: 'Epic dark orchestral battle music with fast taiko drums, intense choir, and distorted electric guitar riffs.',
  },
  {
    modality: 'video_audio',
    titleZh: '[写实] 冰岛巨型瀑布 FPV 穿越机航拍',
    titleEn: '[Realistic] Icelandic Waterfall FPV Drone Dive',
    visualZh:
      'FPV drone shot diving down a majestic Icelandic waterfall surrounded by lush green moss and basalt columns under golden hour sunlight, mist rising into a rainbow.',
    soundscape: 'Roaring waterfall rushing water, wind whooshing past the camera, distant seabirds calling.',
    music: 'Epic cinematic acoustic guitar and soaring cello.',
  },
  {
    modality: 'image',
    titleZh: '[生图] 东方赛博霓虹商业海报（含中文排版）',
    titleEn: '[Image] Cyberpunk Shanghai Neon Poster (Typography)',
    visualZh:
      '超清商业电影海报摄影，雨夜霓虹闪烁的未来上海外滩街道，一位身着机能风银色夹克的少女回眸凝视镜头，景深虚化光斑，顶部醒目发光现代中文字体排版写着“未来纪元 2026”，极致光影细节，8K画质。',
    visualEn:
      'Ultra-HD commercial movie poster photography, futuristic rain-slicked Shanghai Bund street glowing with neon reflections at night, a young woman in a sleek silver techwear jacket looking back over her shoulder at the camera, creamy bokeh light orbs, bold glowing modern title typography at the top reading "FUTURE ERA 2026", cinematic lighting, 8K detail.',
  },
  {
    modality: 'image',
    titleZh: '[生图] 胶片质感午后咖啡馆肖像',
    titleEn: '[Image] Medium Format Film Afternoon Tokyo Cafe',
    visualZh:
      'Hasselblad medium format film photography, soft golden afternoon sunlight streaming through wooden blinds onto a cozy minimalist Tokyo cafe table, a ceramic pour-over coffee dripper with rising steam beside an open sketchbook, natural film grain, ultra-detailed textures.',
  },
  {
    modality: 'llm_vlm',
    titleZh: '[推理] 为 AI 视频导演生成 3 组新海诚风分镜提示词',
    titleEn: '[Reasoning] Write 3 Makoto Shinkai Anime Storyboard Prompts',
    visualZh:
      '请帮我构思 3 组极具画面感的新海诚风格动画短片分镜，每组包含：1) 英文 Visual & Camera 镜头提示词；2) Soundscape 环境音描述；3) Background Music 配乐描述。',
    visualEn:
      'Please design 3 vivid Makoto Shinkai-style anime short film storyboards. For each shot include: 1) Visual & Camera prompt; 2) Soundscape description; 3) Background Music description.',
  },
  {
    modality: 'llm_vlm',
    titleZh: '[视觉] 深度解析图片构图并反推生图/生视频 Prompt',
    titleEn: '[Vision] Analyze Composition & Reverse-Engineer T2I/T2V Prompt',
    visualZh:
      '请仔细观察这张图片的主体、光影色调、镜头景别与艺术风格，先做简要中文分析，然后反推出一段高质量的英文生图/生视频 Prompt。',
    visualEn:
      'Carefully examine the subject, lighting, color grading, camera framing, and artistic style of this image. Provide a brief breakdown first, then reverse-engineer a detailed English T2I / T2V generation prompt.',
  },
]

const COMFY_PACK_I18N: Record<string, [string, string, string, string, string, string]> = {
  wan22_i2v_flf2v: [
    '万相 Wan2.2 14B · 图生视频 + 首尾帧双工作流',
    'Wan2.2 14B · Image-to-Video + First/Last Frame Dual Workflows',
    '新手首选 · 4步极速',
    'Beginner Pick · 4-Step Fast',
    '含「单图动起来」与「首尾双图丝滑过渡」2 套中文画布，G4 约 25 秒出片，纯官方内置节点零红框报错',
    'Includes Single-Image I2V & First/Last-Frame Smooth Transition workflows (~25s on G4, pure built-in nodes)',
  ],
  minimax_h3_i2v_flf2v: [
    'MiniMax-H3 Turbo · 图生有声视频 + 首尾帧双工作流',
    'MiniMax-H3 Turbo · Audio-Video I2V + First/Last Frame Workflows',
    '自带立体声音效 · 8步加速',
    'Synced Stereo Audio · 8-Step',
    '含「单图生有声视频」与「首尾双图有声过渡」2 套极简画布，一次生成高清动态画面 + 同步环境音效/配乐/对白',
    'Includes Single-Image & First/Last-Frame Audio-Video workflows generating HD motion with synced SFX, music & dialogue',
  ],
  ltx23_flf2v: [
    'LTX-2.3 (22B) · 首尾帧电影级运镜有声工作流',
    'LTX-2.3 (22B) · Cinematic First/Last-Frame Camera Control + Audio',
    '电影推拉摇移 · 仅 2 个权重',
    'Cinematic Camera · Only 2 Weights',
    '专为首尾关键帧大幅度镜头运动优化（如高空俯拍平滑推镜至低角度特写 + 自动合成配乐音轨）',
    'Optimized for dramatic camera motion between keyframes with automatic synced soundtrack',
  ],
  hunyuan15_i2v_1080p: [
    '混元 HunyuanVideo 1.5 · 单图直出 1080P 超分工作流',
    'HunyuanVideo 1.5 · Single-Image Direct 1080P Super-Res Workflow',
    '720P + 1080P 双路超清',
    '720P + 1080P Dual Output',
    '已默认激活潜空间超分管线，传 1 张图一键自动渲染 720P 原片与 1920×1080 超高清成片',
    'Latent super-resolution enabled by default — upload 1 image for both 720P base and 1920×1080 HD output',
  ],
}

export function localizeComfyPack(lang: Language, pack: ComfyPresetPackItem) {
  const entry = COMFY_PACK_I18N[pack.id]
  if (entry) {
    return {
      title: tr(lang, entry[0], entry[1]),
      badge: tr(lang, entry[2], entry[3]),
      scenario: tr(lang, entry[4], entry[5]),
    }
  }
  return {
    title: localizeServerText(lang, pack.title),
    badge: localizeServerText(lang, pack.badge),
    scenario: localizeServerText(lang, pack.scenario),
  }
}

export const DEFAULT_COMFY_PRESET_PACKS: ComfyPresetPackItem[] = [
  {
    id: 'wan22_i2v_flf2v',
    title: '万相 Wan2.2 14B · 图生视频 + 首尾帧双工作流',
    badge: '新手首选 · 4步极速',
    scenario: '含「单图动起来」与「首尾双图丝滑过渡」2 套中文画布，G4 约 25 秒出片，纯官方内置节点零红框报错',
    approx_size_gb: 35.4,
    workflows: ['01_Wan2.2_极速单图生视频(4步傻瓜版).json', '02_Wan2.2_首尾帧丝滑过渡(双图4步极速).json'],
    installed_models: 0,
    total_models: 6,
    workflows_installed: false,
    ready: false,
  },
  {
    id: 'minimax_h3_i2v_flf2v',
    title: 'MiniMax-H3 Turbo · 图生有声视频 + 首尾帧双工作流',
    badge: '自带立体声音效 · 8步加速',
    scenario: '含「单图生有声视频」与「首尾双图有声过渡」2 套极简画布，一次生成高清动态画面 + 同步环境音效/配乐/对白',
    approx_size_gb: 39.1,
    workflows: ['03_MiniMax-H3_极速图生有声视频(单图带立体声).json', '04_MiniMax-H3_首尾帧有声过渡(双图带立体声).json'],
    installed_models: 0,
    total_models: 5,
    workflows_installed: false,
    ready: false,
  },
  {
    id: 'ltx23_flf2v',
    title: 'LTX-2.3 (22B) · 首尾帧电影级运镜有声工作流',
    badge: '电影推拉摇移 · 仅 2 个权重',
    scenario: '专为首尾关键帧大幅度镜头运动优化（如高空俯拍平滑推镜至低角度特写 + 自动合成配乐音轨）',
    approx_size_gb: 36.3,
    workflows: ['05_LTX-2.3_首尾帧电影运镜(双图极速带音效).json'],
    installed_models: 0,
    total_models: 2,
    workflows_installed: false,
    ready: false,
  },
  {
    id: 'hunyuan15_i2v_1080p',
    title: '混元 HunyuanVideo 1.5 · 单图直出 1080P 超分工作流',
    badge: '720P + 1080P 双路超清',
    scenario: '已默认激活潜空间超分管线，传 1 张图一键自动渲染 720P 原片与 1920×1080 超高清成片',
    approx_size_gb: 43.5,
    workflows: ['06_Hunyuan1.5_单图直出1080P超清视频.json'],
    installed_models: 0,
    total_models: 7,
    workflows_installed: false,
    ready: false,
  },
]
