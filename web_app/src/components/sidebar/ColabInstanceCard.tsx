import { useEffect, useState } from 'react'
import {
  Cloud,
  Copy,
  KeyRound,
  Link2,
  Loader2,
  Power,
  RefreshCw,
  Rocket,
  UserCheck,
  UserMinus,
  UserPlus,
} from 'lucide-react'
import { api } from '../../api/client'
import { GPU_CHOICES } from '../../constants/catalog'
import { useStudioStore } from '../../store/useStudioStore'
import type { GPUChoice } from '../../types/studio'
import { maskEmailDisplay, maskUrlDisplay, tr } from '../../utils/i18n'

export function ColabInstanceCard() {
  const {
    language,
    maskServerUrl,
    cliLoggedIn,
    accountEmail,
    officialCuBalance,
    officialBurnRate,
    activeVmCount,
    wsKeepaliveConnected,
    showOAuthCodeInput,
    oauthAuthUrl,
    wakeGpuChoice,
    isWakingColab,
    isReleasingColab,
    colabServerUrl,
    hasAdminPassword,
    isConnected,
    totalBudgetCu,
    sessionCuUsed,
    cuBurnRatePerHour,
    setWakeGpuChoice,
    startGoogleOAuth,
    submitOAuthCode,
    cancelOAuthInput,
    logoutGoogle,
    wakeColabHeadless,
    disconnectAllColab,
    saveServerConnection,
    refreshBridgeAccount,
    showToast,
  } = useStudioStore()

  const [oauthCode, setOauthCode] = useState('')
  const [urlInput, setUrlInput] = useState(colabServerUrl)
  const [pwInput, setPwInput] = useState('')
  const [showManual, setShowManual] = useState(false)

  useEffect(() => {
    setUrlInput(colabServerUrl)
  }, [colabServerUrl])

  const displayEmail = cliLoggedIn
    ? accountEmail
      ? maskEmailDisplay(accountEmail, maskServerUrl)
      : tr(language, '已连接', 'Connected')
    : tr(language, '未绑定', 'Not bound')

  const remainingCu =
    officialCuBalance !== null ? Math.max(0, officialCuBalance) : Math.max(0, totalBudgetCu - sessionCuUsed)
  const burnRate = officialBurnRate !== null ? Math.max(0, officialBurnRate) : Math.max(0, cuBurnRatePerHour)

  const handleCopyPassword = async () => {
    try {
      const data = await api.revealAdminPassword()
      if (!data.password) {
        showToast(tr(language, '当前服务地址尚未保存管理密码', 'No management password saved for this URL'))
        return
      }
      await navigator.clipboard.writeText(data.password)
      showToast(tr(language, '已复制管理密码（用户名：easycolab）', 'Copied management password (user: easycolab)'))
    } catch {
      showToast(tr(language, '复制管理密码失败', 'Failed to copy password'))
    }
  }

  return (
    <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 shadow-xs space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
          <Cloud className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span>{tr(language, 'Google Colab 云算力实例', 'Google Colab Cloud Runtime')}</span>
        </div>
        <button
          type="button"
          onClick={() => void refreshBridgeAccount()}
          className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          title={tr(language, '刷新账号与 CU 余额', 'Refresh Account & CU Balance')}
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Account Bar */}
      <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 px-2.5 py-2 border border-slate-200/70 dark:border-slate-700/70">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 ${cliLoggedIn ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">{displayEmail}</div>
            {cliLoggedIn && (
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <span>CU: {remainingCu.toFixed(1)}</span>
                <span>·</span>
                <span>{burnRate.toFixed(1)}/h</span>
                {activeVmCount > 0 && (
                  <span className="text-emerald-600 dark:text-emerald-400">· {activeVmCount} VM</span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!cliLoggedIn ? (
            <button
              type="button"
              onClick={() => void startGoogleOAuth(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{tr(language, '绑定账号', 'Bind')}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void startGoogleOAuth(true)}
                className="p-1.5 rounded-md text-slate-500 hover:text-blue-600 hover:bg-blue-500/10"
                title={tr(language, '切换 Google 账号', 'Switch Google Account')}
              >
                <UserCheck className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void logoutGoogle()}
                className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-500/10"
                title={tr(language, '退出 Google 账号', 'Sign Out Google Account')}
              >
                <UserMinus className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Inline OAuth Code Paste Box */}
      {showOAuthCodeInput && (
        <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-2.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-blue-700 dark:text-blue-300 font-medium">
            <span>{tr(language, '粘贴浏览器中的 Google 授权码：', 'Paste Google authorization code:')}</span>
            {oauthAuthUrl && (
              <a
                href={oauthAuthUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-blue-500"
              >
                {tr(language, '重新打开授权页', 'Reopen')}
              </a>
            )}
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={oauthCode}
              onChange={(e) => setOauthCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  void submitOAuthCode(oauthCode)
                  setOauthCode('')
                }
              }}
              placeholder="4/0A..."
              className="flex-1 min-w-0 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
            <button
              type="button"
              onClick={() => {
                void submitOAuthCode(oauthCode)
                setOauthCode('')
              }}
              className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
            >
              {tr(language, '确认', 'OK')}
            </button>
            <button
              type="button"
              onClick={cancelOAuthInput}
              className="px-2 py-1 rounded-md text-xs text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* GPU Selector & Headless Wake Button */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <select
            value={wakeGpuChoice}
            onChange={(e) => void setWakeGpuChoice(e.target.value as GPUChoice)}
            disabled={isWakingColab}
            className="w-[126px] shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          >
            {GPU_CHOICES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={isWakingColab || isReleasingColab}
            onClick={() => void wakeColabHeadless()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-all"
          >
            {isWakingColab ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
            <span>
              {isWakingColab
                ? tr(language, '正在唤醒部署...', 'Waking & Deploying...')
                : tr(language, '唤醒实例并部署', 'Wake & Deploy')}
            </span>
          </button>
        </div>

        {/* Keepalive badge & Manual Tunnel Toggle */}
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5 min-w-0">
            {colabServerUrl ? (
              <span className="font-mono truncate max-w-[180px]" title={maskUrlDisplay(colabServerUrl, maskServerUrl)}>
                {maskUrlDisplay(colabServerUrl, maskServerUrl)}
              </span>
            ) : (
              <span>{tr(language, '未连接隧道地址', 'No tunnel URL')}</span>
            )}
            {wsKeepaliveConnected && (
              <span
                className="px-1.5 py-0.2 rounded bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 text-[10px] font-medium shrink-0"
                title={tr(language, '服务端后台 WebSocket 保活已激活，关闭标签页不断线', 'Server background keepalive active')}
              >
                WS
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {hasAdminPassword && (
              <button
                type="button"
                onClick={() => void handleCopyPassword()}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title={tr(language, '复制管理密码（供打开 Gradio / ComfyUI 登录）', 'Copy management password (for Gradio / ComfyUI login)')}
              >
                <Copy className="w-3 h-3" />
                <span>{tr(language, '密码', 'Pwd')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowManual((v) => !v)}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              <Link2 className="w-3 h-3" />
              <span>{tr(language, '手动连接', 'Manual')}</span>
            </button>
          </div>
        </div>

        {/* Manual URL + Admin Password Form */}
        {showManual && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-2.5 space-y-2">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://xxxx.gradio.live"
              className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={pwInput}
                  onChange={(e) => setPwInput(e.target.value)}
                  placeholder={
                    hasAdminPassword
                      ? tr(language, '已保存管理密码（留空保持不变）', 'Password saved (leave empty to keep)')
                      : tr(language, '管理密码 (24~256位)', 'Admin Password (24-256 chars)')
                  }
                  className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-7 pr-2 py-1.5 text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  void saveServerConnection(urlInput, pwInput)
                  setPwInput('')
                }}
                className="px-3 py-1.5 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium hover:opacity-90"
              >
                {tr(language, '连接', 'Connect')}
              </button>
            </div>
          </div>
        )}

        {/* Release All Button */}
        {(isConnected || activeVmCount > 0) && (
          <button
            type="button"
            disabled={isReleasingColab}
            onClick={() => void disconnectAllColab()}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/8 hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 px-3 py-1.5 text-xs font-medium transition-colors"
          >
            {isReleasingColab ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Power className="w-3.5 h-3.5" />}
            <span>{tr(language, '断开并释放全部实例（停止计费）', 'Disconnect & Release All Runtimes (0 CU/h)')}</span>
          </button>
        )}
      </div>
    </section>
  )
}
