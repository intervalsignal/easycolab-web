import { Download, Film, FolderOpen, Image as ImageIcon, RefreshCw, Trash2 } from 'lucide-react'
import { useStudioStore } from '../../store/useStudioStore'
import { formatBytes, formatDuration, tr } from '../../utils/i18n'

export function MediaGalleryStrip() {
  const {
    language,
    mediaDir,
    localMediaItems,
    selectedMediaFilename,
    selectLocalMedia,
    refreshLocalMedia,
    deleteLocalMedia,
  } = useStudioStore()

  const activeItem = localMediaItems.find((i) => i.filename === selectedMediaFilename) || localMediaItems[0] || null

  return (
    <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
            {tr(language, '作品预览与本地成片库', 'Output Preview & Local Gallery')}
          </span>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
            {localMediaItems.length}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          {mediaDir && (
            <span className="hidden sm:inline-flex items-center gap-1 font-mono truncate max-w-[240px]" title={mediaDir}>
              <FolderOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{mediaDir}</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => void refreshLocalMedia(false)}
            className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            title={tr(language, '刷新本地作品列表', 'Refresh local gallery')}
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Stage */}
      {activeItem ? (
        <div className="space-y-2">
          <div className="rounded-xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center min-h-[260px] max-h-[420px]">
            {activeItem.is_image ? (
              <img
                key={activeItem.filename}
                src={activeItem.url}
                alt={activeItem.filename}
                className="max-h-[420px] w-auto object-contain"
              />
            ) : (
              <video
                key={activeItem.filename}
                src={activeItem.url}
                controls
                playsInline
                className="max-h-[420px] w-full object-contain"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono font-medium text-slate-700 dark:text-slate-200 truncate">
                {activeItem.filename}
              </span>
              <span className="text-[11px] text-slate-400 font-mono shrink-0">
                {formatBytes(activeItem.size_bytes)}
              </span>
              {activeItem.elapsed_seconds ? (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-mono shrink-0">
                  {formatDuration(language, activeItem.elapsed_seconds, true)}
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={`${activeItem.url}?download=1`}
                download={activeItem.filename}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium hover:opacity-90"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{tr(language, '下载文件', 'Download')}</span>
              </a>
              <button
                type="button"
                onClick={() => void deleteLocalMedia(activeItem.filename)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 hover:border-rose-500/40"
                title={tr(language, '删除此文件', 'Delete file')}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 py-12 text-center space-y-1.5">
          <Film className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {tr(language, '暂无本地生成作品，生成完成后将自动回传并在此预览', 'No local outputs yet. Generated media will auto-save and preview here.')}
          </div>
        </div>
      )}

      {/* Horizontal Thumbnail Strip */}
      {localMediaItems.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {localMediaItems.map((item) => {
            const active = activeItem?.filename === item.filename
            return (
              <button
                key={item.filename}
                type="button"
                onClick={() => selectLocalMedia(item.filename)}
                className={`shrink-0 w-36 rounded-lg border p-1.5 text-left transition-all ${
                  active
                    ? 'border-blue-500 bg-blue-500/8'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50 dark:bg-slate-950/60'
                }`}
              >
                <div className="h-16 rounded bg-slate-900 overflow-hidden flex items-center justify-center mb-1">
                  {item.is_image ? (
                    <img src={item.url} alt={item.filename} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-slate-400">
                      <Film className="w-5 h-5" />
                      <span className="text-[9px] font-mono mt-0.5">MP4</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1 text-[10px] font-mono text-slate-700 dark:text-slate-300 truncate">
                  {item.is_image ? <ImageIcon className="w-2.5 h-2.5 shrink-0" /> : <Film className="w-2.5 h-2.5 shrink-0" />}
                  <span className="truncate">{item.filename}</span>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
