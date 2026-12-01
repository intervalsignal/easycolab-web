import { SlidersHorizontal } from 'lucide-react'
import { IMAGE_RESOLUTIONS, VIDEO_DURATION_PRESETS, VIDEO_RESOLUTIONS } from '../../constants/catalog'
import { findModelSpec, useStudioStore } from '../../store/useStudioStore'
import type { ReasoningEffort } from '../../types/studio'
import { snapVideoFrames, tr } from '../../utils/i18n'

export function AdaptiveParamsCard() {
  const {
    language,
    selectedModelId,
    customModels,
    taskModeId,
    selectedVideoRes,
    selectedImageRes,
    numFrames,
    inferenceSteps,
    seed,
    randomizeSeed,
    batchCount,
    denoisingStrength,
    enableThinking,
    reasoningEffort,
    contextLengthK,
    maxNewTokens,
    temperature,
    topP,
    presencePenalty,
    autoDownloadBrowser,
    setField,
    setEnableThinking,
    setContextLengthK,
    setReasoningEffort,
    setAutoDownloadBrowser,
  } = useStudioStore()

  const spec = findModelSpec(selectedModelId, customModels)
  if (spec.modality === 'comfyui') return null

  return (
    <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 shadow-xs space-y-3">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
        <SlidersHorizontal className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
        <span>
          {spec.modality === 'llm_vlm'
            ? tr(language, '对话推理与上下文参数', 'LLM Reasoning & Context Params')
            : spec.modality === 'image'
              ? tr(language, '图像采样参数', 'Image Sampling Parameters')
              : tr(language, '音视频采样参数', 'Video & Audio Parameters')}
        </span>
      </div>

      {/* LLM / VLM Parameters */}
      {spec.modality === 'llm_vlm' && (
        <div className="space-y-2.5 text-xs">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-slate-700 dark:text-slate-300 font-medium">
              {tr(language, '深度思考模式 (<think>)', 'Deep Thinking (<think>)')}
            </span>
            <input
              type="checkbox"
              checked={enableThinking}
              onChange={(e) => setEnableThinking(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
          </label>

          {enableThinking && (
            <div className="space-y-1">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {tr(language, '推理深度 (Reasoning Effort)', 'Reasoning Effort')}
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(['low', 'medium', 'high', 'xhigh'] as ReasoningEffort[]).map((eff) => (
                  <button
                    key={eff}
                    type="button"
                    onClick={() => void setReasoningEffort(eff)}
                    className={`py-1 rounded-md text-[11px] font-medium uppercase ${
                      reasoningEffort === eff
                        ? 'bg-violet-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {eff}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-600 dark:text-slate-300">{tr(language, '上下文窗口 (Context)', 'Context Length')}</span>
              <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">{contextLengthK}K</span>
            </div>
            <input
              type="range"
              min={4}
              max={256}
              step={4}
              value={contextLengthK}
              onChange={(e) => void setContextLengthK(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-400">
              {[8, 32, 64, 128, 256].map((k) => (
                <button key={k} type="button" onClick={() => void setContextLengthK(k)} className="hover:text-blue-500">
                  {k}K
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Max Tokens</label>
              <input
                type="number"
                min={256}
                max={65536}
                step={512}
                value={maxNewTokens}
                onChange={(e) => setField('maxNewTokens', Number(e.target.value))}
                className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Temperature ({temperature.toFixed(2)})</label>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={temperature}
                onChange={(e) => setField('temperature', Number(e.target.value))}
                className="w-full accent-blue-600 mt-1.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-500">
            <div>
              <div className="flex justify-between">
                <span>Top-P</span>
                <span className="font-mono">{topP.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={topP}
                onChange={(e) => setField('topP', Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>
            <div>
              <div className="flex justify-between">
                <span>Presence</span>
                <span className="font-mono">{presencePenalty.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.1}
                value={presencePenalty}
                onChange={(e) => setField('presencePenalty', Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>
          </div>
        </div>
      )}

      {/* Video / Image Parameters */}
      {spec.modality !== 'llm_vlm' && (
        <div className="space-y-2.5 text-xs">
          <div>
            <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
              {tr(language, '输出分辨率', 'Resolution')}
            </label>
            <select
              value={spec.modality === 'image' ? selectedImageRes.id : selectedVideoRes.id}
              onChange={(e) => {
                if (spec.modality === 'image') {
                  const found = IMAGE_RESOLUTIONS.find((r) => r.id === e.target.value)
                  if (found) setField('selectedImageRes', found)
                } else {
                  const found = VIDEO_RESOLUTIONS.find((r) => r.id === e.target.value)
                  if (found) setField('selectedVideoRes', found)
                }
              }}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-xs text-slate-800 dark:text-slate-100"
            >
              {(spec.modality === 'image' ? IMAGE_RESOLUTIONS : VIDEO_RESOLUTIONS).map((r) => (
                <option key={r.id} value={r.id}>
                  {language === 'en' ? r.labelEn : r.labelZh}
                </option>
              ))}
            </select>
          </div>

          {spec.modality === 'video_audio' && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-600 dark:text-slate-300">{tr(language, '视频时长 / 帧数', 'Duration / Frames')}</span>
                <span className="font-mono text-blue-600 dark:text-blue-400">
                  {numFrames}f (~{(numFrames / 24).toFixed(1)}s)
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1">
                {VIDEO_DURATION_PRESETS.map((p) => (
                  <button
                    key={p.frames}
                    type="button"
                    onClick={() => setField('numFrames', snapVideoFrames(p.frames))}
                    className={`py-1 rounded text-[11px] font-mono font-medium ${
                      numFrames === p.frames
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                <span>{tr(language, '采样步数', 'Steps')}</span>
                <span className="font-mono">{inferenceSteps}</span>
              </div>
              <input
                type="range"
                min={4}
                max={60}
                step={1}
                value={inferenceSteps}
                onChange={(e) => setField('inferenceSteps', Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                <span>{tr(language, '连抽数量', 'Batch')}</span>
                <span className="font-mono">×{batchCount}</span>
              </div>
              <input
                type="range"
                min={1}
                max={4}
                step={1}
                value={batchCount}
                onChange={(e) => setField('batchCount', Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>
          </div>

          {spec.modality === 'image' && taskModeId === 'i2i_edit' && (
            <div>
              <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                <span>{tr(language, '重绘幅度 (Denoising)', 'Denoising Strength')}</span>
                <span className="font-mono">{denoisingStrength.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.15}
                max={1.0}
                step={0.05}
                value={denoisingStrength}
                onChange={(e) => setField('denoisingStrength', Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>
          )}

          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="block text-[11px] text-slate-500 mb-1">Seed</label>
              <input
                type="number"
                value={seed}
                disabled={randomizeSeed}
                onChange={(e) => setField('seed', Number(e.target.value))}
                className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-50 px-2 py-1 font-mono text-xs"
              />
            </div>
            <label className="flex items-center gap-1.5 pt-4 cursor-pointer text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
              <input
                type="checkbox"
                checked={randomizeSeed}
                onChange={(e) => setField('randomizeSeed', e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              <span>{tr(language, '随机种子', 'Random')}</span>
            </label>
          </div>

          <label className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-800 cursor-pointer text-[11px] text-slate-600 dark:text-slate-300">
            <span>{tr(language, '生成后同时触发浏览器下载', 'Also trigger browser download')}</span>
            <input
              type="checkbox"
              checked={autoDownloadBrowser}
              onChange={(e) => void setAutoDownloadBrowser(e.target.checked)}
              className="rounded border-slate-300 text-blue-600"
            />
          </label>
        </div>
      )}
    </section>
  )
}
