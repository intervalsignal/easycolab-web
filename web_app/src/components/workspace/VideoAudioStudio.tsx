import { useState } from 'react'
import { Loader2, Music, Play, Sparkles, Square, Volume2 } from 'lucide-react'
import { PRESET_TEMPLATES } from '../../constants/catalog'
import { findModelSpec, useStudioStore } from '../../store/useStudioStore'
import { formatDuration, tr } from '../../utils/i18n'
import { MediaGalleryStrip } from './MediaGalleryStrip'
import { ImageDropWell, ModeSwitcher } from './ModeSwitcher'

export function VideoAudioStudio() {
  const {
    language,
    selectedModelId,
    customModels,
    taskModeId,
    visualPrompt,
    soundscapePrompt,
    musicPrompt,
    isGenerating,
    progressValue,
    currentJobElapsed,
    setTaskMode,
    setField,
    startGeneration,
    cancelGeneration,
  } = useStudioStore()

  const [firstFrame, setFirstFrame] = useState<{ dataUrl: string; rawBase64: string } | null>(null)
  const [lastFrame, setLastFrame] = useState<{ dataUrl: string; rawBase64: string } | null>(null)

  const spec = findModelSpec(selectedModelId, customModels)
  const presets = PRESET_TEMPLATES.filter((p) => p.modality === 'video_audio')

  return (
    <div className="space-y-4">
      <ModeSwitcher lang={language} modes={spec.modes} activeModeId={taskModeId} onSelect={setTaskMode} />

      {/* Prompt & Frame Input Card */}
      <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
            <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>{tr(language, '提示词与镜头编排', 'Prompt & Storyboard Controls')}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((tpl, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setField('visualPrompt', language === 'en' && tpl.visualEn ? tpl.visualEn : tpl.visualZh)
                  setField('soundscapePrompt', tpl.soundscape || '')
                  setField('musicPrompt', tpl.music || '')
                }}
                className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-blue-500/15 hover:text-blue-700 dark:hover:text-blue-300 text-slate-600 dark:text-slate-300 transition-colors"
              >
                {language === 'en' ? tpl.titleEn : tpl.titleZh}
              </button>
            ))}
          </div>
        </div>

        {taskModeId === 'fl2va' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ImageDropWell
              lang={language}
              label={tr(language, '首帧参考图 (First Frame · index 0)', 'First Frame (index 0)')}
              previewUrl={firstFrame?.dataUrl || null}
              onChange={setFirstFrame}
            />
            <ImageDropWell
              lang={language}
              label={tr(language, '尾帧参考图 (Last Frame · 可选)', 'Last Frame (Optional)')}
              previewUrl={lastFrame?.dataUrl || null}
              onChange={setLastFrame}
            />
          </div>
        )}

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
            {tr(language, '画面主体与运镜描述 (Visual & Camera Prompt)', 'Visual & Camera Prompt')}
          </label>
          <textarea
            rows={4}
            value={visualPrompt}
            onChange={(e) => setField('visualPrompt', e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isGenerating) {
                void startGeneration(firstFrame?.rawBase64, lastFrame?.rawBase64)
              }
            }}
            placeholder={tr(
              language,
              '描述画面主体、动作细节、镜头推拉摇移、光影氛围与风格...',
              'Describe subject, motion, camera movement, lighting, and visual style...',
            )}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40 resize-y"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              <Volume2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>{tr(language, '环境音效与人声对白 (Soundscape - 可选)', 'Soundscape & Dialogue (Optional)')}</span>
            </label>
            <textarea
              rows={2}
              value={soundscapePrompt}
              onChange={(e) => setField('soundscapePrompt', e.target.value)}
              placeholder={tr(language, '如：列车铁轨轰鸣、海风呼啸、清脆雨声...', 'e.g., Train wheels clacking, ocean breeze, soft dialogue...')}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
          <div>
            <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              <Music className="w-3.5 h-3.5 text-violet-500" />
              <span>{tr(language, '背景配乐风格 (Background Music - 可选)', 'Background Music (Optional)')}</span>
            </label>
            <textarea
              rows={2}
              value={musicPrompt}
              onChange={(e) => setField('musicPrompt', e.target.value)}
              placeholder={tr(language, '如：抒情钢琴与弦乐、赛博朋克合成器...', 'e.g., Nostalgic solo piano and strings, cyberpunk synth...')}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
        </div>

        {/* Action Row */}
        <div className="flex items-center gap-3 pt-1">
          {!isGenerating ? (
            <button
              type="button"
              onClick={() => void startGeneration(firstFrame?.rawBase64, lastFrame?.rawBase64)}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:opacity-95 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {tr(language, '开始生成电影级有声视频 (Ctrl+Enter)', 'Generate Cinematic Video + 32kHz Stereo Audio (Ctrl+Enter)')}
              </span>
            </button>
          ) : (
            <>
              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between text-xs font-medium text-blue-600 dark:text-blue-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {tr(language, '正在云端 GPU 采样渲染...', 'Rendering on cloud GPU...')}
                  </span>
                  <span className="font-mono">
                    {Math.round(progressValue * 100)}% · {formatDuration(language, currentJobElapsed, true)}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-600 to-violet-600 transition-all duration-300"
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
