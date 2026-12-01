import { useEffect, useState } from 'react'
import { Loader2, X } from 'lucide-react'
import { RunLogPanel } from './components/console/RunLogPanel'
import { TopBar } from './components/layout/TopBar'
import { CustomHFModal } from './components/modals/CustomHFModal'
import { OnboardingModal } from './components/modals/OnboardingModal'
import { WebLoginScreen } from './components/modals/WebLoginScreen'
import { AdaptiveParamsCard } from './components/sidebar/AdaptiveParamsCard'
import { ColabInstanceCard } from './components/sidebar/ColabInstanceCard'
import { ModelCenterCard } from './components/sidebar/ModelCenterCard'
import { TelemetryChartsCard } from './components/sidebar/TelemetryChartsCard'
import { ChatAndGatewayStudio } from './components/workspace/ChatAndGatewayStudio'
import { ComfyUIStudio } from './components/workspace/ComfyUIStudio'
import { ImageStudio } from './components/workspace/ImageStudio'
import { VideoAudioStudio } from './components/workspace/VideoAudioStudio'
import { findModelSpec, useStudioStore } from './store/useStudioStore'
import { tr } from './utils/i18n'

export default function App() {
  const {
    authChecked,
    webAuthRequired,
    webAuthenticated,
    language,
    selectedModelId,
    customModels,
    showRightLog,
    toastMessage,
    bootstrap,
  } = useStudioStore()

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-500 gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        <span>Loading EasyColab Web Studio...</span>
      </div>
    )
  }

  if (webAuthRequired && !webAuthenticated) {
    return <WebLoginScreen />
  }

  const activeSpec = findModelSpec(selectedModelId, customModels)

  const sidebarContent = (
    <div className="space-y-3 p-3">
      <ColabInstanceCard />
      <TelemetryChartsCard />
      <ModelCenterCard />
      <AdaptiveParamsCard />
    </div>
  )

  return (
    <div className="h-screen flex flex-col bg-slate-100/90 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
      <TopBar onToggleMobileSidebar={() => setMobileSidebarOpen((v) => !v)} />

      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Desktop Left Sidebar */}
        <aside className="hidden lg:block w-[356px] shrink-0 border-r border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/80 overflow-y-auto">
          {sidebarContent}
        </aside>

        {/* Mobile / Tablet Slide-over Sidebar */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div className="w-[340px] max-w-[88vw] bg-slate-50 dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 overflow-y-auto shadow-2xl">
              <div className="flex items-center justify-between px-3.5 pt-3">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {tr(language, '算力与模型控制栏', 'Compute & Models')}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  className="p-1 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {sidebarContent}
            </div>
            <div className="flex-1 bg-black/45" onClick={() => setMobileSidebarOpen(false)} />
          </div>
        )}

        {/* Center Studio Workspace */}
        <main className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-5">
          <div className="max-w-5xl mx-auto space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {language === 'en' ? activeSpec.nameEn : activeSpec.nameZh}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {language === 'en' ? activeSpec.summaryEn : activeSpec.summaryZh}
                </p>
              </div>
              <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                {activeSpec.repoId}
              </span>
            </div>

            {activeSpec.modality === 'comfyui' ? (
              <ComfyUIStudio />
            ) : activeSpec.modality === 'llm_vlm' ? (
              <ChatAndGatewayStudio />
            ) : activeSpec.modality === 'image' ? (
              <ImageStudio />
            ) : (
              <VideoAudioStudio />
            )}
          </div>
        </main>

        {/* Right Collapsible Console Log Panel */}
        {showRightLog && (
          <>
            <div className="hidden xl:flex h-full">
              <RunLogPanel />
            </div>
            <div className="fixed inset-0 z-40 xl:hidden flex justify-end">
              <div className="flex-1 bg-black/45" onClick={() => useStudioStore.getState().setShowRightLog(false)} />
              <div className="h-full shadow-2xl">
                <RunLogPanel />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Modals */}
      <CustomHFModal />
      <OnboardingModal />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg">
          {toastMessage}
        </div>
      )}
    </div>
  )
}
