import { useEffect, useRef, useState } from 'react'
import {
  Brain,
  ChevronDown,
  ChevronRight,
  Copy,
  KeyRound,
  Loader2,
  Network,
  RefreshCw,
  Send,
  Square,
  Trash2,
} from 'lucide-react'
import { PRESET_TEMPLATES } from '../../constants/catalog'
import { findModelSpec, useStudioStore } from '../../store/useStudioStore'
import { formatDuration, maskUrlDisplay, tr } from '../../utils/i18n'
import { ImageDropWell, ModeSwitcher } from './ModeSwitcher'

export function ChatAndGatewayStudio() {
  const {
    language,
    maskServerUrl,
    selectedModelId,
    customModels,
    taskModeId,
    visualPrompt,
    chatHistory,
    isGenerating,
    currentJobElapsed,
    colabServerUrl,
    apiAccessKey,
    apiRequestCount,
    loadedContextLength,
    setTaskMode,
    setField,
    startGeneration,
    cancelGeneration,
    clearChatHistory,
    regenerateApiKey,
    updateApiAccessKey,
    showToast,
  } = useStudioStore()

  const [vlmImage, setVlmImage] = useState<{ dataUrl: string; rawBase64: string } | null>(null)
  const [expandedThinking, setExpandedThinking] = useState<Record<string, boolean>>({})
  const [apiKeyDraft, setApiKeyDraft] = useState(apiAccessKey)
  const chatEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setApiKeyDraft(apiAccessKey)
  }, [apiAccessKey])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatHistory])

  const spec = findModelSpec(selectedModelId, customModels)
  const presets = PRESET_TEMPLATES.filter((p) => p.modality === 'llm_vlm')

  const copyText = async (txt: string, label: string) => {
    await navigator.clipboard.writeText(txt)
    showToast(tr(language, `已复制 ${label}`, `Copied ${label}`))
  }

  const baseUrl = colabServerUrl || 'https://your-tunnel.gradio.live'
  const displayBase = maskUrlDisplay(baseUrl, maskServerUrl)
  const claudeCodeCmd = `ANTHROPIC_BASE_URL="${baseUrl}" ANTHROPIC_AUTH_TOKEN="${apiAccessKey}" claude --model Qwen3.8-27B`
  const curlOpenAICmd = `curl "${baseUrl}/v1/chat/completions" \\\n  -H "Authorization: Bearer ${apiAccessKey}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"model":"Qwen3.8-27B","messages":[{"role":"user","content":"Hello!"}]}'`

  return (
    <div className="space-y-4">
      <ModeSwitcher lang={language} modes={spec.modes} activeModeId={taskModeId} onSelect={setTaskMode} />

      {taskModeId === 'api' ? (
        /* Dual-Protocol OpenAI & Anthropic API Gateway Panel */
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-500/12 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Network className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {tr(language, 'OpenAI & Anthropic 双协议公网 API 网关', 'OpenAI & Anthropic Dual-Protocol API Gateway')}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {tr(
                    language,
                    '推理接口采用独立 Bearer / x-api-key 鉴权，可直接接入 Claude Code、Cursor、Cline 与任意 OpenAI SDK',
                    'Protected by dedicated Bearer / x-api-key auth. Ready for Claude Code, Cursor, Cline & any OpenAI/Anthropic SDK.',
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                {tr(language, '请求数', 'Requests')}: {apiRequestCount}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-indigo-500/12 text-indigo-700 dark:text-indigo-300">
                CTX: {Math.round(loadedContextLength / 1024)}K
              </span>
            </div>
          </div>

          {/* Endpoints */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>OpenAI Base URL (Cursor / SDK)</span>
                <button
                  type="button"
                  onClick={() => void copyText(`${baseUrl}/v1`, 'OpenAI Base URL')}
                  className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                >
                  <Copy className="w-3 h-3" /> {tr(language, '复制', 'Copy')}
                </button>
              </div>
              <div className="font-mono text-xs text-slate-800 dark:text-slate-200 truncate">{displayBase}/v1</div>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>Anthropic Base URL (Claude Code)</span>
                <button
                  type="button"
                  onClick={() => void copyText(baseUrl, 'Anthropic Base URL')}
                  className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                >
                  <Copy className="w-3 h-3" /> {tr(language, '复制', 'Copy')}
                </button>
              </div>
              <div className="font-mono text-xs text-slate-800 dark:text-slate-200 truncate">{displayBase}</div>
            </div>
          </div>

          {/* API Key Management */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <KeyRound className="w-3.5 h-3.5 text-amber-500" />
              <span>{tr(language, '独立推理 API Key (Bearer / x-api-key)', 'Inference API Key (Bearer / x-api-key)')}</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                type={maskServerUrl ? 'password' : 'text'}
                value={apiKeyDraft}
                onChange={(e) => setApiKeyDraft(e.target.value)}
                className="flex-1 min-w-[200px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-mono text-slate-800 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => void updateApiAccessKey(apiKeyDraft)}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
              >
                {tr(language, '保存并同步云端', 'Save & Sync')}
              </button>
              <button
                type="button"
                onClick={() => void copyText(apiAccessKey, 'API Key')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{tr(language, '复制', 'Copy')}</span>
              </button>
              <button
                type="button"
                onClick={() => void regenerateApiKey()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{tr(language, '重新生成', 'Regenerate')}</span>
              </button>
            </div>
          </div>

          {/* Code Snippets */}
          <div className="space-y-3 pt-1">
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="font-semibold text-slate-200">Claude Code 一键启动命令</span>
                <button
                  type="button"
                  onClick={() => void copyText(claudeCodeCmd, 'Claude Code 命令')}
                  className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300"
                >
                  <Copy className="w-3 h-3" /> {tr(language, '复制', 'Copy')}
                </button>
              </div>
              <pre className="text-[11px] font-mono text-emerald-300 overflow-x-auto whitespace-pre-wrap break-all">
                {maskServerUrl ? claudeCodeCmd.replace(baseUrl, displayBase).replace(apiAccessKey, 'sk-colab-••••••••') : claudeCodeCmd}
              </pre>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="font-semibold text-slate-200">OpenAI cURL 测试</span>
                <button
                  type="button"
                  onClick={() => void copyText(curlOpenAICmd, 'cURL 命令')}
                  className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300"
                >
                  <Copy className="w-3 h-3" /> {tr(language, '复制', 'Copy')}
                </button>
              </div>
              <pre className="text-[11px] font-mono text-sky-300 overflow-x-auto whitespace-pre-wrap break-all">
                {maskServerUrl ? curlOpenAICmd.replace(baseUrl, displayBase).replace(apiAccessKey, 'sk-colab-••••••••') : curlOpenAICmd}
              </pre>
            </div>
          </div>
        </div>
      ) : (
        /* Interactive Reasoning Chat & Vision Studio */
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 shadow-xs flex flex-col min-h-[560px]">
          <div className="px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {presets.map((tpl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setField('visualPrompt', language === 'en' && tpl.visualEn ? tpl.visualEn : tpl.visualZh)}
                  className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-blue-500/15 hover:text-blue-600 dark:hover:text-blue-300 text-slate-600 dark:text-slate-300"
                >
                  {language === 'en' ? tpl.titleEn : tpl.titleZh}
                </button>
              ))}
            </div>
            {chatHistory.length > 0 && (
              <button
                type="button"
                onClick={clearChatHistory}
                className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-rose-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{tr(language, '清空对话', 'Clear')}</span>
              </button>
            )}
          </div>

          {/* Chat Message Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 max-h-[460px]">
            {chatHistory.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <Brain className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700" />
                <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {language === 'en' ? spec.nameEn : spec.nameZh}
                </div>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  {language === 'en' ? spec.summaryEn : spec.summaryZh}
                </p>
              </div>
            ) : (
              chatHistory.map((turn) => {
                const isUser = turn.role === 'user'
                const thinkOpen = expandedThinking[turn.turnId] ?? true
                return (
                  <div key={turn.turnId} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed space-y-2 ${
                        isUser
                          ? 'bg-blue-600 text-white rounded-br-sm'
                          : 'bg-slate-100 dark:bg-slate-800/90 text-slate-800 dark:text-slate-100 rounded-bl-sm border border-slate-200/70 dark:border-slate-700/70'
                      }`}
                    >
                      {turn.imagePreviewUrl && (
                        <img
                          src={turn.imagePreviewUrl}
                          alt="upload"
                          className="max-h-40 rounded-lg border border-white/20"
                        />
                      )}
                      {!isUser && turn.thinking && (
                        <div className="rounded-lg bg-slate-200/70 dark:bg-slate-900/80 border border-slate-300/60 dark:border-slate-700/70 overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedThinking((prev) => ({ ...prev, [turn.turnId]: !thinkOpen }))
                            }
                            className="w-full px-2.5 py-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300"
                          >
                            {thinkOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                            <span>{tr(language, '深度思考过程 (Chain of Thought)', 'Reasoning Process (<think>)')}</span>
                          </button>
                          {thinkOpen && (
                            <pre className="px-2.5 pb-2 text-[11px] font-mono whitespace-pre-wrap text-slate-600 dark:text-slate-400 max-h-60 overflow-y-auto">
                              {turn.thinking}
                            </pre>
                          )}
                        </div>
                      )}
                      <div className="whitespace-pre-wrap break-words">
                        {turn.content || (!isUser && isGenerating ? tr(language, '正在思考生成中...', 'Thinking...') : '')}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Vision Upload + Composer */}
          <div className="p-3.5 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
            {taskModeId === 'vlm' && (
              <ImageDropWell
                lang={language}
                label={tr(language, '上传视觉分析图片 (VLM Vision Input)', 'Upload Image for Vision Analysis')}
                previewUrl={vlmImage?.dataUrl || null}
                onChange={setVlmImage}
              />
            )}

            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={visualPrompt}
                onChange={(e) => setField('visualPrompt', e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isGenerating) {
                    void startGeneration(vlmImage?.rawBase64, null, vlmImage?.dataUrl)
                  }
                }}
                placeholder={tr(
                  language,
                  '输入问题、代码需求或视觉分析指令（Ctrl+Enter 发送）...',
                  'Ask anything, paste code, or analyze images (Ctrl+Enter to send)...',
                )}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40 resize-none"
              />
              {!isGenerating ? (
                <button
                  type="button"
                  onClick={() => void startGeneration(vlmImage?.rawBase64, null, vlmImage?.dataUrl)}
                  className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{tr(language, '发送', 'Send')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void cancelGeneration()}
                  className="h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <Square className="w-3 h-3 fill-current" />
                  <span className="font-mono">{formatDuration(language, currentJobElapsed, true)}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
