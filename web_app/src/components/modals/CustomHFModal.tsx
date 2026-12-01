import { useEffect, useState } from 'react'
import { Download, Flame, Loader2, Lock, Plus, Search, X } from 'lucide-react'
import { api } from '../../api/client'
import { useStudioStore } from '../../store/useStudioStore'
import type { HFModelDetail, HFTrendingModel } from '../../types/studio'
import { tr } from '../../utils/i18n'

const CATEGORIES = [
  { id: 'all', zh: '全部热门', en: 'All Trending' },
  { id: 'gguf', zh: 'GGUF 量化', en: 'GGUF' },
  { id: 'llm', zh: '大语言/视觉', en: 'LLM / VLM' },
  { id: 'image_video', zh: '生图 / 视频', en: 'Image / Video' },
]

function statusBadgeClass(status?: string): string {
  switch (status) {
    case 'great':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
    case 'good':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
    case 'a100':
      return 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
    case 'heavy':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
    default:
      return 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
  }
}

export function CustomHFModal() {
  const { language, showCustomHFModal, isConnected, setShowCustomHFModal, registerCustomHFModel } = useStudioStore()

  const [category, setCategory] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [loadingList, setLoadingList] = useState(false)
  const [trending, setTrending] = useState<HFTrendingModel[]>([])
  const [selectedDetail, setSelectedDetail] = useState<HFModelDetail | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  const [repoInput, setRepoInput] = useState('')
  const [patternInput, setPatternInput] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [modality, setModality] = useState('auto')
  const [submitting, setSubmitting] = useState(false)

  const loadTrending = async (cat: string, sq: string, force = false) => {
    setLoadingList(true)
    try {
      const res = await api.hfTrending(cat, sq, force)
      setTrending(res.models || [])
    } catch {
      setTrending([])
    } finally {
      setLoadingList(false)
    }
  }

  useEffect(() => {
    if (showCustomHFModal) {
      void loadTrending(category, searchQuery, false)
    }
  }, [showCustomHFModal])

  if (!showCustomHFModal) return null

  const inspectRepo = async (repoId: string, suggestedPattern = '') => {
    setRepoInput(repoId)
    setPatternInput(suggestedPattern)
    setLoadingDetail(true)
    try {
      const detail = await api.hfDetail(repoId)
      if (detail.ok) setSelectedDetail(detail)
    } catch {
      // ignore
    } finally {
      setLoadingDetail(false)
    }
  }

  const handleImport = async (autoDownload: boolean) => {
    if (!repoInput.trim()) return
    setSubmitting(true)
    try {
      await registerCustomHFModel(repoInput, patternInput, displayName, modality, autoDownload)
      setShowCustomHFModal(false)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
      <div className="w-full max-w-4xl max-h-[88vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-orange-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {tr(language, '导入自定义 HuggingFace 模型仓库', 'Import Custom HuggingFace Model Repo')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowCustomHFModal(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left: Trending & Search */}
          <div className="space-y-3 flex flex-col">
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void loadTrending(category, searchQuery, true)
                  }}
                  placeholder={tr(language, '搜索 HF 仓库（如 Qwen、FLUX、Llama GGUF）...', 'Search HF repos (e.g. Qwen, FLUX, GGUF)...')}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadTrending(category, searchQuery, true)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
              >
                {tr(language, '搜索', 'Search')}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCategory(c.id)
                    void loadTrending(c.id, searchQuery, false)
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium ${
                    category === c.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {language === 'en' ? c.en : c.zh}
                </button>
              ))}
            </div>

            <div className="flex-1 min-h-[280px] max-h-[380px] overflow-y-auto space-y-2 pr-1">
              {loadingList ? (
                <div className="py-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{tr(language, '正在拉取 HuggingFace 实时趋势...', 'Fetching HuggingFace trending...')}</span>
                </div>
              ) : trending.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  {tr(language, '暂无结果，你也可以直接在右侧手动输入 Owner/Repo', 'No results. You can also enter Owner/Repo directly on the right.')}
                </div>
              ) : (
                trending.map((item) => (
                  <button
                    key={item.repo_id}
                    type="button"
                    onClick={() => void inspectRepo(item.repo_id, item.suggested_pattern)}
                    className={`w-full text-left rounded-xl border p-2.5 transition-all ${
                      repoInput === item.repo_id
                        ? 'border-blue-500 bg-blue-500/8'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-950/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {item.repo_id}
                      </span>
                      <div className="flex items-center gap-1 shrink-0 text-[10px] text-slate-400 font-mono">
                        {item.is_gated && <Lock className="w-3 h-3 text-amber-500" />}
                        <span>♥ {item.likes}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px]">
                      {item.param_label && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 font-mono font-semibold">
                          {item.param_label}
                        </span>
                      )}
                      <span className={`px-1.5 py-0.5 rounded font-medium ${statusBadgeClass(item.deploy_status)}`}>
                        {language === 'en' ? item.deploy_label_en : item.deploy_label_zh}
                      </span>
                      <span className="text-slate-400 font-mono">{item.pipeline_tag}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Right: Config Form & Weight File Picker */}
          <div className="space-y-3">
            <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  HuggingFace Repo ID / URL
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={repoInput}
                    onChange={(e) => setRepoInput(e.target.value)}
                    placeholder="unsloth/Qwen3.8-27B-GGUF"
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => void inspectRepo(repoInput)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {tr(language, '探测', 'Inspect')}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    {tr(language, '文件名过滤 (可选)', 'File Pattern (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={patternInput}
                    onChange={(e) => setPatternInput(e.target.value)}
                    placeholder="*Q4_K_M*.gguf"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    {tr(language, '模型模态', 'Modality')}
                  </label>
                  <select
                    value={modality}
                    onChange={(e) => setModality(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                  >
                    <option value="auto">{tr(language, '自动识别', 'Auto Detect')}</option>
                    <option value="llm_vlm">LLM / VLM</option>
                    <option value="image">{tr(language, '图像生成', 'Image')}</option>
                    <option value="video_audio">{tr(language, '视频生成', 'Video')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  {tr(language, '自定义显示名称（可选）', 'Display Name (Optional)')}
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={tr(language, '留空默认使用仓库名', 'Leave empty to use repo name')}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            {/* Detail Preview */}
            {loadingDetail ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{tr(language, '正在解析仓库结构与权重文件...', 'Inspecting repo metadata & weight files...')}</span>
              </div>
            ) : selectedDetail ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2 max-h-56 overflow-y-auto text-xs">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-100">{selectedDetail.repo_id}</span>
                  {selectedDetail.license && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
                      {selectedDetail.license}
                    </span>
                  )}
                  {selectedDetail.architecture && (
                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-mono">
                      {selectedDetail.architecture}
                    </span>
                  )}
                </div>

                {selectedDetail.weight_files && selectedDetail.weight_files.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold text-slate-500">
                      {tr(language, '点击选择单个量化/权重文件：', 'Click a weight file to populate filter:')}
                    </div>
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {selectedDetail.weight_files.map((wf) => (
                        <button
                          key={wf.filename}
                          type="button"
                          onClick={() => setPatternInput(wf.filename)}
                          className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded-md text-[11px] text-left ${
                            patternInput === wf.filename
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="font-mono truncate">{wf.filename}</span>
                          <span className="font-mono shrink-0 opacity-80">
                            {wf.size_gb > 0 ? `${wf.size_gb.toFixed(1)}G · ` : ''}
                            {language === 'en' ? wf.fit_en : wf.fit_zh}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={submitting || !repoInput.trim()}
                onClick={() => void handleImport(false)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{tr(language, '添加到模型中心', 'Add to Model Center')}</span>
              </button>
              <button
                type="button"
                disabled={submitting || !repoInput.trim() || !isConnected}
                onClick={() => void handleImport(true)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                <span>{tr(language, '导入并立即下载', 'Import & Download')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
