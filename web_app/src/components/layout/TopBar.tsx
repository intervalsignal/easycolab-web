import {
  BookOpen,
  Eye,
  EyeOff,
  Globe,
  LogOut,
  Menu,
  Moon,
  ShieldAlert,
  Sun,
  Terminal,
  Zap,
} from 'lucide-react'
import { findModelSpec, useStudioStore } from '../../store/useStudioStore'
import { formatUptime, tr } from '../../utils/i18n'

interface TopBarProps {
  onToggleMobileSidebar: () => void
}

export function TopBar({ onToggleMobileSidebar }: TopBarProps) {
  const {
    language,
    darkMode,
    maskServerUrl,
    isConnected,
    gpuName,
    uptimeSeconds,
    selectedModelId,
    customModels,
    loadedModelIds,
    showRightLog,
    webAuthRequired,
    unprotectedPublicBind,
    version,
    toggleDarkMode,
    toggleLanguage,
    setMaskServerUrl,
    setShowRightLog,
    openOnboarding,
    logoutWeb,
  } = useStudioStore()

  const activeSpec = findModelSpec(selectedModelId, customModels)
  const activeLoaded = loadedModelIds.includes(activeSpec.id)

  return (
    <header className="shrink-0 border-b border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm">
      {unprotectedPublicBind && (
        <div className="flex items-center justify-center gap-2 bg-amber-500/15 border-b border-amber-500/30 px-3 py-1 text-xs text-amber-700 dark:text-amber-300">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>
            {tr(
              language,
              '安全提醒：当前监听非本地地址且未设置 EASYCOLAB_WEB_PASSWORD，公网部署时请务必配置访问密码以保护 Google OAuth 凭证。',
              'Security notice: Bound to a non-loopback address without EASYCOLAB_WEB_PASSWORD. Set a password before exposing over the network.',
            )}
          </span>
        </div>
      )}
      <div className="h-12 px-3 sm:px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onToggleMobileSidebar}
            className="lg:hidden p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            title={tr(language, '算力与模型侧边栏', 'Compute & Model Sidebar')}
          >
            <Menu className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-sm">
              <Zap className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm tracking-tight text-slate-900 dark:text-slate-100">EasyColab</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                  Web v{version}
                </span>
              </div>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800 min-w-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium truncate ${
                isConnected
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
              <span className="truncate max-w-[200px]">{gpuName}</span>
            </span>

            {isConnected && (
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 hidden xl:inline">
                {formatUptime(uptimeSeconds)}
              </span>
            )}

            <span
              className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                activeLoaded || activeSpec.modality === 'comfyui'
                  ? 'bg-blue-500/12 text-blue-700 dark:text-blue-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {language === 'en' ? activeSpec.nameEn : activeSpec.nameZh}
              {activeSpec.modality !== 'comfyui' && (
                <span className="opacity-75">
                  · {activeLoaded ? tr(language, '显存已就绪', 'In VRAM') : tr(language, '未装载', 'Unloaded')}
                </span>
              )}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void setMaskServerUrl(!maskServerUrl)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-colors ${
              maskServerUrl
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title={tr(language, '录屏防泄密打码开关（隐藏隧道地址与邮箱）', 'Privacy mask toggle (hide tunnel URLs & email)')}
          >
            {maskServerUrl ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{tr(language, maskServerUrl ? '已打码' : '打码', maskServerUrl ? 'Masked' : 'Mask')}</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleLanguage()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title={tr(language, '切换为英文界面', 'Switch to Chinese')}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{language === 'en' ? '中文' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleDarkMode()}
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title={tr(language, '切换深浅色主题', 'Toggle Light/Dark Theme')}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => openOnboarding(0)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title={tr(language, '4 步快速上手指南', '4-Step Quick Start Guide')}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{tr(language, '指南', 'Guide')}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRightLog(!showRightLog)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-colors ${
              showRightLog
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title={tr(language, '展开/折叠右侧运行日志终端', 'Toggle Right Run Log Console')}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{tr(language, '终端', 'Logs')}</span>
          </button>

          {webAuthRequired && (
            <button
              type="button"
              onClick={() => void logoutWeb()}
              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10 transition-colors"
              title={tr(language, '退出 Web 登录', 'Lock / Sign Out Web')}
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
