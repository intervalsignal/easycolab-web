import { Activity, Clock, HardDrive, Layers } from 'lucide-react'
import { useStudioStore } from '../../store/useStudioStore'
import { tr } from '../../utils/i18n'

function buildSmoothPath(points: number[], width: number, height: number): { line: string; area: string } {
  if (points.length < 2) {
    const y = height - 4
    return { line: `M 0 ${y} L ${width} ${y}`, area: `M 0 ${height} L 0 ${y} L ${width} ${y} L ${width} ${height} Z` }
  }
  const padY = 4
  const usableH = height - padY * 2
  const coords = points.map((v, i) => ({
    x: (i / (points.length - 1)) * width,
    y: height - padY - Math.max(0, Math.min(1, v)) * usableH,
  }))
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i]
    const p1 = coords[i + 1]
    const cx = ((p0.x + p1.x) / 2).toFixed(1)
    d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`
  }
  const area = `${d} L ${width} ${height} L 0 ${height} Z`
  return { line: d, area }
}

function metricColor(pct: number): string {
  if (pct >= 0.85) return '#ef4444'
  if (pct >= 0.65) return '#f59e0b'
  return '#10b981'
}

export function TelemetryChartsCard() {
  const {
    language,
    isConnected,
    vramUsedGb,
    vramTotalGb,
    ramUsedGb,
    ramTotalGb,
    diskUsedGb,
    diskTotalGb,
    shmTotalGb,
    shmFreeGb,
    drivePersisted,
    driveFreeGb,
    vramHistoryPct,
    ramHistoryPct,
    diskHistoryPct,
    combinedChartMode,
    idleTimeoutMinutes,
    idleRemainingSeconds,
    setCombinedChartMode,
    setIdleTimeoutMinutes,
  } = useStudioStore()

  const vramPct = vramTotalGb > 0 ? vramUsedGb / vramTotalGb : 0
  const ramPct = ramTotalGb > 0 ? ramUsedGb / ramTotalGb : 0
  const diskPct = diskTotalGb > 0 ? diskUsedGb / diskTotalGb : 0

  const idleChoices = [
    { value: 15, label: tr(language, '15分', '15m') },
    { value: 30, label: tr(language, '30分', '30m') },
    { value: 60, label: tr(language, '60分', '60m') },
    { value: 0, label: tr(language, '关闭', 'Off') },
  ]

  const metrics = [
    {
      key: 'vram',
      label: tr(language, 'GPU 显存', 'VRAM'),
      used: vramUsedGb,
      total: vramTotalGb,
      pct: vramPct,
      history: vramHistoryPct,
      color: '#3b82f6',
    },
    {
      key: 'ram',
      label: tr(language, '系统内存', 'RAM'),
      used: ramUsedGb,
      total: ramTotalGb,
      pct: ramPct,
      history: ramHistoryPct,
      color: '#10b981',
    },
    {
      key: 'disk',
      label: tr(language, '实例磁盘', 'Disk'),
      used: diskUsedGb,
      total: diskTotalGb,
      pct: diskPct,
      history: diskHistoryPct,
      color: '#f59e0b',
    },
  ]

  return (
    <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 shadow-xs space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
          <Activity className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>{tr(language, '实时算力与存储遥测', 'Live Telemetry & Watchdog')}</span>
        </div>
        <button
          type="button"
          onClick={() => void setCombinedChartMode(!combinedChartMode)}
          className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
        >
          <Layers className="w-3 h-3" />
          <span>{combinedChartMode ? tr(language, '分项', 'Split') : tr(language, '叠加', 'Overlay')}</span>
        </button>
      </div>

      {/* Charts */}
      {combinedChartMode ? (
        <div className="space-y-2">
          <div className="h-24 rounded-lg border border-slate-200/70 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 p-1.5">
            <svg viewBox="0 0 280 80" preserveAspectRatio="none" className="w-full h-full">
              {[20, 40, 60].map((y) => (
                <line key={y} x1="0" y1={y} x2="280" y2={y} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="3 3" strokeWidth="0.7" />
              ))}
              {metrics.map((m) => {
                const { line } = buildSmoothPath(m.history, 280, 80)
                return <path key={m.key} d={line} fill="none" stroke={m.color} strokeWidth="2" strokeLinecap="round" />
              })}
            </svg>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono">
            {metrics.map((m) => (
              <div key={m.key} className="rounded-md bg-slate-50 dark:bg-slate-800/60 px-2 py-1">
                <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.color }} />
                  <span>{m.label}</span>
                </div>
                <div className="font-semibold text-slate-800 dark:text-slate-100">
                  {m.total > 0 ? `${m.used.toFixed(1)}/${m.total.toFixed(0)}G` : '--'}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {metrics.map((m) => {
            const stroke = isConnected ? metricColor(m.pct) : '#94a3b8'
            const { line, area } = buildSmoothPath(m.history, 260, 34)
            return (
              <div key={m.key} className="rounded-lg border border-slate-200/60 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-2.5 py-1.5">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-medium text-slate-700 dark:text-slate-200">{m.label}</span>
                  <span className="font-mono text-slate-600 dark:text-slate-300">
                    {m.total > 0
                      ? `${m.used.toFixed(1)} / ${m.total.toFixed(0)} GB (${Math.round(m.pct * 100)}%)`
                      : '--'}
                  </span>
                </div>
                <svg viewBox="0 0 260 34" preserveAspectRatio="none" className="w-full h-7">
                  <defs>
                    <linearGradient id={`grad-${m.key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
                      <stop offset="100%" stopColor={stroke} stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <path d={area} fill={`url(#grad-${m.key})`} />
                  <path d={line} fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </div>
            )
          })}
        </div>
      )}

      {/* Storage Badges (Drive + /dev/shm) */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${
            drivePersisted
              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
          }`}
        >
          <HardDrive className="w-3 h-3" />
          <span>
            {drivePersisted
              ? tr(language, `Drive 已持久化 (${driveFreeGb.toFixed(0)}G 余)`, `Drive Mounted (${driveFreeGb.toFixed(0)}G free)`)
              : tr(language, 'Drive 未挂载', 'Drive Unmounted')}
          </span>
        </span>
        {shmTotalGb > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-mono">
            SHM {shmFreeGb.toFixed(0)}/{shmTotalGb.toFixed(0)}G
          </span>
        )}
      </div>

      {/* Idle Auto-Shutdown Watchdog */}
      <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300 font-medium">
            <Clock className="w-3 h-3" />
            {tr(language, '闲置自动释放省额度', 'Idle Auto-Shutdown')}
          </span>
          {isConnected && idleTimeoutMinutes > 0 && (
            <span className="font-mono text-amber-600 dark:text-amber-400">
              {Math.ceil(idleRemainingSeconds / 60)}m {tr(language, '后休眠', 'left')}
            </span>
          )}
        </div>
        <div className="grid grid-cols-4 gap-1">
          {idleChoices.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => void setIdleTimeoutMinutes(c.value)}
              className={`py-1 rounded-md text-[11px] font-medium transition-colors ${
                idleTimeoutMinutes === c.value
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
