import { useEffect, useRef } from 'react'
import { Terminal, Trash2 } from 'lucide-react'
import { useStudioStore } from '../../store/useStudioStore'
import { formatDuration, tr } from '../../utils/i18n'

function lineColorClass(line: string): string {
  const low = line.toLowerCase()
  if (low.includes('error') || low.includes('失败') || low.includes('异常') || low.includes('oom')) {
    return 'text-rose-400'
  }
  if (line.includes('───')) {
    return 'text-sky-400 font-semibold'
  }
  if (line.includes('%') && (line.includes('|') || line.includes('it/s') || line.includes('B/s'))) {
    return 'text-emerald-400'
  }
  if (low.includes('成功') || low.includes('就绪') || low.includes('completed') || low.includes('acquired')) {
    return 'text-emerald-300'
  }
  return 'text-slate-300'
}

export function RunLogPanel() {
  const {
    language,
    statusMessage,
    liveConsoleLines,
    isGenerating,
    isDownloadingWeights,
    isLoadingModel,
    isWakingColab,
    progressValue,
    modelTaskProgress,
    currentJobElapsed,
    clearConsole,
  } = useStudioStore()

  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'auto' })
  }, [liveConsoleLines.length])

  const activeProgress = isGenerating ? progressValue : isDownloadingWeights || isLoadingModel ? modelTaskProgress : 0
  const busy = isGenerating || isDownloadingWeights || isLoadingModel || isWakingColab

  return (
    <aside className="w-[340px] shrink-0 border-l border-slate-200/90 dark:border-slate-800 bg-slate-950 text-slate-200 flex flex-col h-full">
      <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
          <Terminal className="w-3.5 h-3.5 text-emerald-400" />
          <span>{tr(language, '云端实时日志与进度流', 'Live Cloud Console & Progress')}</span>
        </div>
        <button
          type="button"
          onClick={clearConsole}
          className="p-1 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800"
          title={tr(language, '清空控制台', 'Clear console')}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Status & Progress Bar */}
      <div className="px-3.5 py-2.5 border-b border-slate-800/90 bg-slate-900/70 space-y-2 shrink-0">
        <div className="text-[11px] leading-snug text-slate-200">{statusMessage}</div>
        {busy && (
          <div className="space-y-1">
            <div className="flex justify-between text-[10px] font-mono text-slate-400">
              <span>
                {isWakingColab
                  ? tr(language, '正在唤醒实例', 'Waking VM')
                  : isGenerating
                    ? tr(language, '推理生成中', 'Generating')
                    : isDownloadingWeights
                      ? tr(language, '下载权重中', 'Downloading')
                      : tr(language, '装载显存中', 'Loading VRAM')}
              </span>
              <span>
                {activeProgress > 0 ? `${Math.round(activeProgress * 100)}%` : '...'}
                {isGenerating && currentJobElapsed > 0 ? ` · ${formatDuration(language, currentJobElapsed, true)}` : ''}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  isWakingColab ? 'bg-amber-400 animate-pulse w-2/3' : 'bg-emerald-500'
                }`}
                style={isWakingColab ? undefined : { width: `${Math.max(4, Math.min(100, Math.round(activeProgress * 100)))}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Dark Console Stream */}
      <div className="flex-1 overflow-y-auto p-3 font-mono text-[11px] leading-relaxed space-y-1">
        {liveConsoleLines.map((line, idx) => (
          <div key={idx} className={`break-words whitespace-pre-wrap ${lineColorClass(line)}`}>
            {line}
          </div>
        ))}
        <div ref={endRef} />
      </div>
    </aside>
  )
}
