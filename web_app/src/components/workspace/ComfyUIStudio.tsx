import { useState } from 'react'
import {
  CheckCircle2,
  CloudDownload,
  Copy,
  ExternalLink,
  HardDrive,
  Loader2,
  PackageCheck,
  Play,
  RefreshCw,
  Square,
  Trash2,
  Workflow,
} from 'lucide-react'
import { api } from '../../api/client'
import { COMFY_WEIGHT_SUBFOLDERS, localizeComfyPack } from '../../constants/catalog'
import { findModelSpec, useStudioStore } from '../../store/useStudioStore'
import { maskUrlDisplay, tr } from '../../utils/i18n'
import { MediaGalleryStrip } from './MediaGalleryStrip'
import { ModeSwitcher } from './ModeSwitcher'

export function ComfyUIStudio() {
  const {
    language,
    maskServerUrl,
    isConnected,
    selectedModelId,
    customModels,
    taskModeId,
    comfyRunning,
    comfyStarting,
    comfySyncingDrive,
    comfyDownloadingWeight,
    comfyInstallingPackId,
    comfyProgress,
    comfyStatusMessage,
    comfyPublicUrl,
    comfyQueueRunning,
    comfyQueuePending,
    comfyPersistenceLabel,
    comfyCustomNodesCount,
    comfyModelsCount,
    comfyWorkflowsCount,
    comfyUnloadOthersOnStart,
    comfyRecentOutputs,
    comfyPresetPacks,
    setTaskMode,
    setComfyUnloadOthers,
    startComfyUI,
    stopComfyUI,
    freeComfyVram,
    syncComfyDrive,
    downloadComfyWeight,
    installComfyPack,
    pullComfyMedia,
    showToast,
  } = useStudioStore()

  const [weightUrl, setWeightUrl] = useState('')
  const [weightFilename, setWeightFilename] = useState('')
  const [weightSubfolder, setWeightSubfolder] = useState(COMFY_WEIGHT_SUBFOLDERS[0])

  const spec = findModelSpec(selectedModelId, customModels)

  const handleOpenComfyCanvas = async () => {
    if (!comfyPublicUrl) return
    try {
      const cred = await api.revealAdminPassword()
      if (cred.password) {
        await navigator.clipboard.writeText(cred.password)
        showToast(
          tr(
            language,
            '已自动复制管理密码！浏览器弹窗登录请填用户名 easycolab 并粘贴密码',
            'Management password copied! Login with username "easycolab" and paste password.',
          ),
        )
      }
    } catch {
      // ignore clipboard errors
    }
    window.open(comfyPublicUrl, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="space-y-4">
      <ModeSwitcher lang={language} modes={spec.modes} activeModeId={taskModeId} onSelect={setTaskMode} />

      {/* ComfyUI Status & Controls Banner */}
      <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${comfyRunning ? 'bg-emerald-500 animate-pulse' : comfyStarting ? 'bg-amber-500 animate-pulse' : 'bg-slate-400'}`} />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {tr(language, 'ComfyUI 云端全屏节点引擎', 'ComfyUI Cloud Node Engine')}
              </h3>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-medium">
                {comfyPersistenceLabel}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{comfyStatusMessage}</p>
          </div>

          <div className="flex flex-wrap gap-2 text-[11px] font-mono">
            <span className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              Nodes: {comfyCustomNodesCount}
            </span>
            <span className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              Models: {comfyModelsCount}
            </span>
            <span className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              Workflows: {comfyWorkflowsCount}
            </span>
            {comfyRunning && (
              <span className="px-2 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                Queue: {comfyQueueRunning}/{comfyQueuePending}
              </span>
            )}
          </div>
        </div>

        {(comfyStarting || comfyDownloadingWeight || Boolean(comfyInstallingPackId)) && (
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-300"
              style={{ width: `${Math.max(5, Math.min(100, Math.round(comfyProgress * 100)))}%` }}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {!comfyRunning ? (
            <button
              type="button"
              disabled={!isConnected || comfyStarting}
              onClick={() => void startComfyUI(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-95 disabled:opacity-50 text-white text-xs font-bold shadow-xs"
            >
              {comfyStarting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>{comfyStarting ? tr(language, '正在部署拉起...', 'Starting...') : tr(language, '一键启动 ComfyUI + 隧道', 'Start ComfyUI + Tunnel')}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void handleOpenComfyCanvas()}
                disabled={!comfyPublicUrl}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{tr(language, '打开全屏节点画布（自动复制密码）', 'Open Fullscreen Canvas (Auto-Copy Pwd)')}</span>
              </button>
              <button
                type="button"
                onClick={() => void startComfyUI(true)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{tr(language, '重启', 'Restart')}</span>
              </button>
              <button
                type="button"
                onClick={() => void stopComfyUI()}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-rose-500/30 bg-rose-500/8 hover:bg-rose-500/15 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>{tr(language, '停止', 'Stop')}</span>
              </button>
            </>
          )}

          <button
            type="button"
            disabled={!isConnected}
            onClick={() => void freeComfyVram()}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{tr(language, '清理显存', 'Free VRAM')}</span>
          </button>

          <button
            type="button"
            disabled={!isConnected || comfySyncingDrive}
            onClick={() => void syncComfyDrive()}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            {comfySyncingDrive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <HardDrive className="w-3.5 h-3.5" />}
            <span>{tr(language, '同步至 Drive', 'Sync Drive')}</span>
          </button>

          <label className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
            <input
              type="checkbox"
              checked={comfyUnloadOthersOnStart}
              onChange={(e) => setComfyUnloadOthers(e.target.checked)}
              className="rounded border-slate-300 text-blue-600"
            />
            <span>{tr(language, '启动时释放其它模型显存', 'Unload other models on start')}</span>
          </label>
        </div>

        {comfyPublicUrl && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 px-3 py-1.5 text-xs">
            <span className="font-mono text-slate-600 dark:text-slate-300 truncate">
              {maskUrlDisplay(comfyPublicUrl, maskServerUrl)}
            </span>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(comfyPublicUrl)
                showToast(tr(language, '已复制 ComfyUI 隧道地址', 'Copied ComfyUI tunnel URL'))
              }}
              className="inline-flex items-center gap-1 text-blue-600 hover:underline shrink-0"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{tr(language, '复制地址', 'Copy URL')}</span>
            </button>
          </div>
        )}
      </div>

      {taskModeId === 'comfy_canvas' ? (
        /* 4 Preset Zero-Setup Workflow Packs */
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
            <Workflow className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>{tr(language, '4 套零基础预置视频工作流模型包（一键配齐权重 + 中文画布）', '4 Zero-Setup Preset Video Workflow Packs')}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {comfyPresetPacks.map((pack) => {
              const loc = localizeComfyPack(language, pack)
              const installing = comfyInstallingPackId === pack.id
              return (
                <div
                  key={pack.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">{loc.title}</h4>
                      <span className="shrink-0 text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        ~{pack.approx_size_gb.toFixed(1)}G
                      </span>
                    </div>
                    <div className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/12 text-blue-700 dark:text-blue-300">
                      {loc.badge}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">{loc.scenario}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    <span className="text-[11px] font-mono text-slate-500 flex items-center gap-1">
                      {pack.ready && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                      {pack.installed_models}/{pack.total_models} {tr(language, '模型已就绪', 'models ready')}
                    </span>
                    <button
                      type="button"
                      disabled={!isConnected || Boolean(comfyInstallingPackId) || comfyDownloadingWeight}
                      onClick={() => void installComfyPack(pack.id)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-50 ${
                        pack.ready ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
                      }`}
                    >
                      {installing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PackageCheck className="w-3.5 h-3.5" />}
                      <span>
                        {installing
                          ? tr(language, '正在配齐...', 'Installing...')
                          : pack.ready
                            ? tr(language, '重检并启动', 'Verify & Launch')
                            : tr(language, '一键配齐模型与画布', '1-Click Install Pack')}
                      </span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        /* Fast Weight Downloader & Cloud Outputs Pull */
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
              <CloudDownload className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{tr(language, '8 线程极速下载权重至 ComfyUI/models（自动持久化）', '8-Thread Fast Weight Downloader to ComfyUI/models')}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={weightUrl}
                onChange={(e) => setWeightUrl(e.target.value)}
                placeholder={tr(language, '直链 URL 或 HF Repo ID', 'Direct URL or HF Repo ID')}
                className="md:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-mono"
              />
              <select
                value={weightSubfolder}
                onChange={(e) => setWeightSubfolder(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono"
              >
                {COMFY_WEIGHT_SUBFOLDERS.map((sub) => (
                  <option key={sub} value={sub}>
                    models/{sub}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={weightFilename}
                onChange={(e) => setWeightFilename(e.target.value)}
                placeholder={tr(language, '指定文件名（可选，直链留空自动识别）', 'Target filename (optional)')}
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-mono"
              />
              <button
                type="button"
                disabled={!isConnected || comfyDownloadingWeight}
                onClick={() => void downloadComfyWeight(weightUrl, weightFilename, weightSubfolder)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {comfyDownloadingWeight ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CloudDownload className="w-3.5 h-3.5" />}
                <span>{tr(language, '极速下载', 'Download')}</span>
              </button>
            </div>
          </div>

          {/* Cloud ComfyUI Output Media */}
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 shadow-xs space-y-3">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
              {tr(language, `云端 ComfyUI 最近输出 (${comfyRecentOutputs.length})`, `Cloud ComfyUI Recent Outputs (${comfyRecentOutputs.length})`)}
            </div>
            {comfyRecentOutputs.length === 0 ? (
              <div className="text-xs text-slate-400 py-4 text-center">
                {tr(language, '暂无云端输出文件，在 ComfyUI 画布出片后会自动同步列表', 'No cloud outputs yet. Render in ComfyUI canvas to see outputs here.')}
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {comfyRecentOutputs.map((out) => (
                  <div key={out.rel_path} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-mono font-medium text-slate-800 dark:text-slate-200 truncate">{out.filename}</div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {out.media_type} · {out.size_mb.toFixed(1)} MB
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void pullComfyMedia(out)}
                      className="px-3 py-1 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shrink-0 hover:opacity-90"
                    >
                      {tr(language, '回传至本机画廊', 'Pull to Gallery')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <MediaGalleryStrip />
        </div>
      )}
    </div>
  )
}
