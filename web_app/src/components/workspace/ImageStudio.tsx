import { useState } from 'react'
import { Loader2, Paintbrush, Sparkles, Square } from 'lucide-react'
import { PRESET_TEMPLATES } from '../../constants/catalog'
import { findModelSpec, useStudioStore } from '../../store/useStudioStore'
import { formatDuration, tr } from '../../utils/i18n'
import { MediaGalleryStrip } from './MediaGalleryStrip'
import { ImageDropWell, ModeSwitcher } from './ModeSwitcher'

export function ImageStudio() {
  const {
    language,
    selectedModelId,
    customModels,
    taskModeId,
    visualPrompt,
    negativePrompt,
    isGenerating,
    progressValue,
    currentJobElapsed,
    setTaskMode,
    setField,
    startGeneration,
    cancelGeneration,
  } = useStudioStore()

  const [refImg1, setRefImg1] = useState<{ dataUrl: string; rawBase64: string } | null>(null)
  const [refImg2, setRefImg2] = useState<{ dataUrl: string; rawBase64: string } | null>(null)

  const spec = findModelSpec(selectedModelId, customModels)
  const presets = PRESET_TEMPLATES.filter((p) => p.modality === 'image')

  return (
    <div className="space-y-4">
      <ModeSwitcher lang={language} modes={spec.modes} activeModeId={taskModeId} onSelect={setTaskMode} />

      <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
            <Sparkles className="w-3.5 h-3.5 text-fuchsia-600 dark:text-fuchsia-400" />
            <span>{tr(language, '图像创作与多图指令编辑', 'Image Generation & Instruction Editing')}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((tpl, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setField('visualPrompt', language === 'en' && tpl.visualEn ? tpl.visualEn : tpl.visualZh)}
                className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-fuchsia-500/15 hover:text-fuchsia-700 dark:hover:text-fuchsia-300 text-slate-600 dark:text-slate-300"
              >
                {language === 'en' ? tpl.titleEn : tpl.titleZh}
              </button>
            ))}
          </div>
        </div>

        {taskModeId === 'i2i_edit' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ImageDropWell
              lang={language}
              label={tr(language, '参考原图 1（主图 · 必选）', 'Reference Image 1 (Primary)')}
              previewUrl={refImg1?.dataUrl || null}
              onChange={setRefImg1}
            />
            <ImageDropWell
              lang={language}
              label={tr(language, '参考原图 2（多图融合 · 可选）', 'Reference Image 2 (Optional)')}
              previewUrl={refImg2?.dataUrl || null}
              onChange={setRefImg2}
            />
          </div>
        )}

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
            {taskModeId === 'i2i_edit'
              ? tr(language, '自然语言修图指令 (Edit Instruction)', 'Natural Language Edit Instruction')
              : tr(language, '画面与中英文排版提示词 (Image Prompt)', 'Image Generation Prompt')}
          </label>
          <textarea
            rows={4}
            value={visualPrompt}
            onChange={(e) => setField('visualPrompt', e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isGenerating) {
                void startGeneration(refImg1?.rawBase64, refImg2?.rawBase64)
              }
            }}
            placeholder={
              taskModeId === 'i2i_edit'
                ? tr(language, '例如：将背景替换为雨夜东京涩谷街头，保留人物面部和服装细节...', 'e.g., Replace background with rainy Tokyo Shibuya street while keeping subject identity...')
                : tr(language, '支持精准中英文海报排版、人像摄影与商业插画描述...', 'Describe composition, lighting, typography, and art style...')
            }
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
            {tr(language, '反向提示词 (Negative Prompt - 可选)', 'Negative Prompt (Optional)')}
          </label>
          <input
            type="text"
            value={negativePrompt}
            onChange={(e) => setField('negativePrompt', e.target.value)}
            placeholder={tr(language, '低画质、模糊、畸变、多余手指...', 'low quality, blurry, artifacts, watermark...')}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </div>

        <div className="flex items-center gap-3 pt-1">
          {!isGenerating ? (
            <button
              type="button"
              onClick={() => void startGeneration(refImg1?.rawBase64, refImg2?.rawBase64)}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 hover:opacity-95 px-4 py-2.5 text-xs font-bold text-white shadow-sm"
            >
              <Paintbrush className="w-4 h-4" />
              <span>
                {taskModeId === 'i2i_edit'
                  ? tr(language, '执行多图指令修图 (Ctrl+Enter)', 'Run Instruction Image Edit (Ctrl+Enter)')
                  : tr(language, '生成 2K 高清图像 (Ctrl+Enter)', 'Generate 2K HD Image (Ctrl+Enter)')}
              </span>
            </button>
          ) : (
            <>
              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between text-xs font-medium text-violet-600 dark:text-violet-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {tr(language, '正在云端生图采样...', 'Generating image on cloud GPU...')}
                  </span>
                  <span className="font-mono">
                    {Math.round(progressValue * 100)}% · {formatDuration(language, currentJobElapsed, true)}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-600 to-fuchsia-600 transition-all duration-300"
                    style={{ width: `${Math.max(4, Math.min(100, Math.round(progressValue * 100)))}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => void cancelGeneration()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2.5 text-xs font-bold text-white"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>{tr(language, '停止', 'Stop')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      <MediaGalleryStrip />
    </div>
  )
}
