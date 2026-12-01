import { useState } from 'react'
import {
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Download,
  Key,
  Loader2,
  Plus,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
import { findModelSpec, getAllModels, useStudioStore } from '../../store/useStudioStore'
import { localizeShardDesc, tr } from '../../utils/i18n'

export function ModelCenterCard() {
  const {
    language,
    isConnected,
    customModels,
    selectedModelId,
    loadedModelIds,
    loadedModelsDetail,
    modelFiles,
    downloadedCount,
    totalCount,
    allDownloaded,
    totalSizeGb,
    isDownloadingWeights,
    isLoadingModel,
    modelTaskProgress,
    selectedOffload,
    hfToken,
    selectModel,
    setSelectedOffload,
    downloadModelWeights,
    loadModelToVram,
    unloadModelFromVram,
    removeCustomHFModel,
    setShowCustomHFModal,
    setHfToken,
  } = useStudioStore()

  const [showShards, setShowShards] = useState(false)
  const [showHfToken, setShowHfToken] = useState(false)
  const [tokenDraft, setTokenDraft] = useState(hfToken)

  const allModels = getAllModels(customModels)
  const activeSpec = findModelSpec(selectedModelId, customModels)
  const isLoaded = loadedModelIds.includes(activeSpec.id)

  return (
    <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 shadow-xs space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
          <Box className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>{tr(language, '开放模型与显存中心', 'Open Model & VRAM Center')}</span>
        </div>
        <button
          type="button"
          onClick={() => setShowCustomHFModal(true)}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20 text-[11px] font-medium"
        >
          <Plus className="w-3 h-3" />
          <span>{tr(language, '导入 HF', 'Import HF')}</span>
        </button>
      </div>

      {/* Model Selector List */}
      <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
        {allModels.map((m) => {
          const selected = m.id === selectedModelId
          const loaded = loadedModelIds.includes(m.id)
          return (
            <div
              key={m.id}
              onClick={() => void selectModel(m.id)}
              className={`group cursor-pointer rounded-lg border px-2.5 py-2 transition-all ${
                selected
                  ? 'border-blue-500 bg-blue-500/8 dark:bg-blue-500/12 shadow-xs'
                  : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-950/40'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {language === 'en' ? m.nameEn : m.nameZh}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {loaded && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                      VRAM
                    </span>
                  )}
                  {m.isCustom && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        void removeCustomHFModel(m.id)
                      }}
                      className="p-0.5 rounded text-slate-400 hover:text-rose-500"
                      title={tr(language, '移除自定义模型', 'Remove custom model')}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {language === 'en' ? m.badgeEn : m.badgeZh}
              </div>
            </div>
          )
        })}
      </div>

      {/* Co-Resident Loaded Models */}
      {loadedModelsDetail.length > 0 && (
        <div className="rounded-lg bg-emerald-500/8 border border-emerald-500/20 p-2 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
            <span className="flex items-center gap-1">
              <Cpu className="w-3 h-3" />
              {tr(language, `显存共驻模型 (${loadedModelsDetail.length})`, `Co-Resident in VRAM (${loadedModelsDetail.length})`)}
            </span>
            <button
              type="button"
              onClick={() => void unloadModelFromVram('all')}
              className="text-[10px] underline hover:text-rose-500"
            >
              {tr(language, '全部卸载', 'Unload All')}
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {loadedModelsDetail.map((lm) => (
              <span
                key={lm.id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-emerald-500/25 text-[10px] text-slate-700 dark:text-slate-200"
              >
                <span className="truncate max-w-[130px]">{lm.name}</span>
                {lm.vram_gb ? <span className="font-mono text-emerald-600 dark:text-emerald-400">{lm.vram_gb.toFixed(0)}G</span> : null}
                <button
                  type="button"
                  onClick={() => void unloadModelFromVram(lm.id)}
                  className="text-slate-400 hover:text-rose-500"
                  title={tr(language, '卸载此模型', 'Unload model')}
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Weight Download & VRAM Load Controls (hidden for ComfyUI studio which has its own panel) */}
      {activeSpec.modality !== 'comfyui' && (
        <div className="space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px]">
            <button
              type="button"
              onClick={() => setShowShards((v) => !v)}
              className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium"
            >
              {showShards ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              <span>
                {tr(language, '权重分片', 'Shards')}: {downloadedCount}/{totalCount}
                {totalSizeGb > 0 ? ` (${totalSizeGb.toFixed(1)} GB)` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTokenDraft(hfToken)
                setShowHfToken((v) => !v)
              }}
              className="inline-flex items-center gap-0.5 text-slate-500 hover:text-blue-600"
            >
              <Key className="w-3 h-3" />
              <span>HF Token</span>
            </button>
          </div>

          {showHfToken && (
            <div className="flex gap-1.5">
              <input
                type="password"
                value={tokenDraft}
                onChange={(e) => setTokenDraft(e.target.value)}
                placeholder="hf_xxxxxxxx (Gated Repos)"
                className="flex-1 min-w-0 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-xs font-mono text-slate-800 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  void setHfToken(tokenDraft.trim())
                  setShowHfToken(false)
                }}
                className="px-2.5 py-1 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
              >
                {tr(language, '保存', 'Save')}
              </button>
            </div>
          )}

          {showShards && modelFiles.length > 0 && (
            <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-2 space-y-1 text-[11px]">
              {modelFiles.map((f) => (
                <div key={f.name} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <CheckCircle2
                      className={`w-3 h-3 shrink-0 ${f.exists ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-700'}`}
                    />
                    <span className="truncate text-slate-700 dark:text-slate-300" title={f.name}>
                      {localizeShardDesc(language, f.desc, f.descEn) || f.name}
                    </span>
                  </div>
                  {f.size_gb > 0 && <span className="font-mono text-slate-400 shrink-0">{f.size_gb.toFixed(1)}G</span>}
                </div>
              ))}
            </div>
          )}

          {/* Offload Strategy for Video Models */}
          {activeSpec.modality === 'video_audio' && (
            <select
              value={selectedOffload}
              onChange={(e) => setSelectedOffload(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-[11px] text-slate-700 dark:text-slate-200"
            >
              <option value="disk">{tr(language, '零拷贝映射 + GPU 常驻（推荐 · 约 5s 加载）', 'Zero-Copy Fast Map + GPU Resident (~5s)')}</option>
              <option value="cpu">{tr(language, 'CPU 内存全量预载（适合长驻多抽）', 'Full CPU RAM Preload')}</option>
            </select>
          )}

          {(isDownloadingWeights || isLoadingModel) && (
            <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-300"
                style={{ width: `${Math.max(4, Math.min(100, Math.round(modelTaskProgress * 100)))}%` }}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!isConnected || isDownloadingWeights || isLoadingModel}
              onClick={() => void downloadModelWeights()}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
            >
              {isDownloadingWeights ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span>{allDownloaded ? tr(language, '校验权重', 'Verify') : tr(language, '下载权重', 'Download')}</span>
            </button>

            <button
              type="button"
              disabled={!isConnected || !allDownloaded || isLoadingModel || isDownloadingWeights}
              onClick={() => void loadModelToVram()}
              className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50 transition-colors ${
                isLoaded ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {isLoadingModel ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
              <span>{isLoaded ? tr(language, '重新装载', 'Reload') : tr(language, '加载到显存', 'Load VRAM')}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
