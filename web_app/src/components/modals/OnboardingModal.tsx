import { useState } from 'react'
import { CheckCircle2, Cloud, Cpu, Download, ShieldCheck, Sparkles, X } from 'lucide-react'
import { useStudioStore } from '../../store/useStudioStore'
import { tr } from '../../utils/i18n'

export function OnboardingModal() {
  const {
    language,
    showOnboarding,
    onboardingStep,
    cliLoggedIn,
    isConnected,
    mediaDir,
    closeOnboarding,
    selectModel,
    toggleLanguage,
  } = useStudioStore()

  const [step, setStep] = useState(onboardingStep)

  if (!showOnboarding) return null

  const steps = [
    {
      title: tr(language, '连接云端 96GB 显卡', 'Connect 96GB Cloud GPU'),
      sub: tr(language, '免开网页一键唤醒 G4 实例，或下载 .ipynb 在 Colab 网页端运行', 'Wake G4 headless in 1 click, or run the .ipynb notebook in browser'),
      icon: Cloud,
      body: (
        <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <div className="rounded-xl border border-blue-500/25 bg-blue-500/8 p-3.5 space-y-1.5">
            <div className="font-bold text-blue-700 dark:text-blue-300">
              {tr(language, '方式一：免网页一键唤醒（Colab Pro / Pro+ / Ultra 推荐）', 'Option 1: 1-Click Headless Wake (Colab Pro / Pro+ / Ultra)')}
            </div>
            <p>
              {tr(
                language,
                '在左侧点击「绑定账号」完成 Google OAuth 授权，选择 G4 / H100 / A100 后点击「唤醒实例并部署」。服务端会自动生成 24+ 位管理密码、拉起云端多模型引擎并在后台维持 WebSocket 保活（关掉浏览器标签页也不掉线）。',
                'Click Bind in the left sidebar to complete Google OAuth, choose G4/H100/A100, and click Wake & Deploy. The Web backend generates a strong management password, deploys the multi-model server, and maintains background keepalive even if you close the browser tab.',
              )}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="font-bold text-slate-800 dark:text-slate-100">
                {tr(language, '方式二：Google Colab 官方网页端运行 .ipynb', 'Option 2: Run .ipynb in Official Google Colab Web')}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {tr(language, '将输出的 gradio.live 隧道链接与管理密码填入左侧「手动连接」即可。', 'Paste the resulting gradio.live URL & management password into Manual Connect on the left.')}
              </p>
            </div>
            <a
              href="/api/local/notebook"
              download="EasyColab_Server.ipynb"
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.ipynb</span>
            </a>
          </div>
        </div>
      ),
    },
    {
      title: tr(language, '下载与多模型显存共驻', 'Download & Multi-Model VRAM'),
      sub: tr(language, 'Google Drive 权重永久复用 + G4 176GB 内存热备加速', 'Google Drive weight persistence + G4 176GB RAM hot-cache'),
      icon: Cpu,
      body: (
        <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <p>
            {tr(
              language,
              '1. 在左侧「开放模型中心」选择任意内置模型（或点击「导入 HF」搜索导入 HuggingFace 热门仓库）。',
              '1. Choose any built-in model in Model Center (or click Import HF to browse/import any HuggingFace repo).',
            )}
          </p>
          <p>
            {tr(
              language,
              '2. 点击「下载权重」开启 8 线程极速并发拉取并自动备份至 Google Drive，下次开机直接秒读复用。',
              '2. Click Download Weights for 8-thread parallel download with automatic Google Drive backup for instant reuse.',
            )}
          </p>
          <p>
            {tr(
              language,
              '3. 点击「加载到显存」。在 96GB G4 实例上支持 Qwen3.8 对话网关与生图/视频模型同时常驻显存，无需反复卸载。',
              '3. Click Load VRAM. On 96GB G4 runtimes, Qwen3.8 LLM gateway and image/video models can co-reside simultaneously.',
            )}
          </p>
        </div>
      ),
    },
    {
      title: tr(language, '四大旗舰工作台快速跳转', 'Explore 4 Flagship Studios'),
      sub: tr(language, '有声视频 · ComfyUI 预置工作流 · 双协议对话网关 · 2K 修图', 'Audio-Video · ComfyUI Packs · Dual-Protocol LLM Gateway · 2K Image Edit'),
      icon: Sparkles,
      body: (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {[
            { id: 'minimax_h3', zh: 'MiniMax-H3 有声视频', en: 'MiniMax-H3 Audio-Video', descZh: '4~15s 电影画面 + 32kHz 立体声', descEn: '4-15s video + 32kHz stereo audio' },
            { id: 'comfyui_studio', zh: 'ComfyUI 节点工作台', en: 'ComfyUI Node Studio', descZh: 'Wan2.2 / LTX-2.3 / 混元 4 套工作流包', descEn: 'Wan2.2 / LTX-2.3 / Hunyuan 4 packs' },
            { id: 'qwen38_27b_gguf', zh: 'Qwen3.8 对话与 API 网关', en: 'Qwen3.8 Chat & API Gateway', descZh: '100 tok/s + Claude Code / Cursor 接入', descEn: '100 tok/s + OpenAI & Anthropic API' },
            { id: 'qwen_image_21', zh: 'Qwen-Image / Z-Image', en: 'Qwen-Image / Z-Image', descZh: '2K 中英文排版海报 & 多图指令修图', descEn: '2K typography & multi-image editing' },
          ].map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                void selectModel(card.id)
                void closeOnboarding()
              }}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 bg-slate-50 dark:bg-slate-950/60 p-3 transition-colors"
            >
              <div className="font-bold text-slate-900 dark:text-slate-100">{language === 'en' ? card.en : card.zh}</div>
              <div className="text-[11px] text-slate-500 mt-1">{language === 'en' ? card.descEn : card.descZh}</div>
            </button>
          ))}
        </div>
      ),
    },
    {
      title: tr(language, '成片自动保存与省额度秘籍', 'Auto-Save & Compute Quota Tips'),
      sub: tr(language, '自动落盘 + 30 分钟闲置看门狗 + 录屏防泄密打码', 'Server auto-save + 30-min idle watchdog + privacy masking'),
      icon: ShieldCheck,
      body: (
        <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3">
            <div className="font-bold text-emerald-700 dark:text-emerald-300">
              {tr(language, '自动落盘目录', 'Auto-Save Directory')}
            </div>
            <div className="font-mono text-[11px] mt-1 break-all">{mediaDir || '~/Videos/EasyColab'}</div>
          </div>
          <p>
            {tr(
              language,
              '• 默认开启 30 分钟闲置自动休眠，创作结束后也可随时点击左侧「断开并释放全部实例」确保计费立即归零。',
              '• 30-minute idle auto-shutdown is enabled by default. Click Release All Runtimes anytime to stop billing immediately.',
            )}
          </p>
          <p>
            {tr(
              language,
              '• 截图或录屏前请开启顶栏「打码」按钮，一键隐藏隧道域名、邮箱与推理密钥。',
              '• Enable the top-bar Mask button before taking screenshots or recording to hide tunnel domains, email, and API keys.',
            )}
          </p>
        </div>
      ),
    },
  ]

  const current = steps[step] || steps[0]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Nav */}
        <div className="md:col-span-4 bg-slate-50 dark:bg-slate-950 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {tr(language, 'EasyColab 上手指南', 'EasyColab Guide')}
              </div>
              <div className="text-[11px] text-slate-500">{tr(language, '4 步开启云端 96GB 创作', '4 steps to 96GB cloud studio')}</div>
            </div>
            <div className="space-y-1">
              {steps.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setStep(idx)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    step === idx
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                >
                  0{idx + 1} · {s.title}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 space-y-1.5 text-[11px]">
            <div className="font-semibold text-slate-500">{tr(language, '环境状态', 'Status')}</div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className={`w-3.5 h-3.5 ${cliLoggedIn ? 'text-emerald-500' : 'text-amber-500'}`} />
              <span>{cliLoggedIn ? tr(language, 'Google 账号已绑定', 'Google Bound') : tr(language, 'Google 未绑定', 'Google Unbound')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className={`w-3.5 h-3.5 ${isConnected ? 'text-emerald-500' : 'text-amber-500'}`} />
              <span>{isConnected ? tr(language, '云端 GPU 已连接', 'Cloud GPU Online') : tr(language, '云端 GPU 未连接', 'Cloud GPU Offline')}</span>
            </div>
          </div>
        </div>

        {/* Right Body */}
        <div className="md:col-span-8 p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-block font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-blue-500/12 text-blue-600 dark:text-blue-400">
                  STEP 0{step + 1} / 04
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-1">{current.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{current.sub}</p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void toggleLanguage()}
                  className="px-2 py-1 rounded-md text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                >
                  {language === 'en' ? '中文' : 'EN'}
                </button>
                <button
                  type="button"
                  onClick={() => void closeOnboarding()}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div>{current.body}</div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-xs font-medium"
            >
              {tr(language, '上一步', 'Back')}
            </button>
            {step < steps.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}
                className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                {tr(language, '下一步', 'Next')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void closeOnboarding()}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                {tr(language, '开始创作', 'Start Creating')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
