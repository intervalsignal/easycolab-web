import { create } from 'zustand'
import { api, ApiError } from '../api/client'
import {
  customDictToModelSpec,
  DEFAULT_COMFY_PRESET_PACKS,
  IMAGE_RESOLUTIONS,
  OPEN_MODEL_CATALOG,
  PRESET_TEMPLATES,
  VIDEO_RESOLUTIONS,
} from '../constants/catalog'
import type {
  ChatTurnItem,
  ComfyOutputMediaItem,
  ComfyPresetPackItem,
  ComfyStatusPayload,
  GPUChoice,
  Language,
  LoadedModelSummary,
  LocalMediaItem,
  ModelFileItem,
  OpenModelSpec,
  PublicSettings,
  ReasoningEffort,
  ResolutionOption,
} from '../types/studio'
import { localizeServerText, maskUrlDisplay, snapVideoFrames, stripEmoji, tr } from '../utils/i18n'

// Non-reactive module-level handles for timers & active polling tokens
let bgTimerId: number | null = null
let elapsedTimerId: number | null = null
let wakeEventSource: EventSource | null = null
let activeGenToken = ''
let jobStartTs = 0
let statusCheckInflight = false
let consecutiveStatusFailures = 0
let tickCounter = 0
let remoteContextSynced = false
let remoteIdleSynced = false
let remoteApiKeySynced = false
let lastTelemetryTs = 0

function pushHistory(prev: number[], used: number, total: number): number[] {
  if (total <= 0) return prev
  const pct = Math.max(0, Math.min(1, used / total))
  if (prev.length === 0) return Array(14).fill(pct)
  const next = [...prev, pct]
  return next.length > 48 ? next.slice(next.length - 48) : next
}

function triggerBrowserDownload(url: string, filename: string) {
  const a = document.createElement('a')
  a.href = `${url}?download=1`
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}

export interface StudioState {
  // Web Auth Gate
  authChecked: boolean
  webAuthRequired: boolean
  webAuthenticated: boolean
  unprotectedPublicBind: boolean
  version: string
  mediaDir: string

  // UI & Persisted Settings
  language: Language
  darkMode: boolean
  maskServerUrl: boolean
  combinedChartMode: boolean
  hasSeenOnboarding: boolean
  autoDownloadBrowser: boolean
  showOnboarding: boolean
  onboardingStep: number
  showCustomHFModal: boolean
  showRightLog: boolean
  toastMessage: string | null

  // Connection & Credentials
  colabServerUrl: string
  hasAdminPassword: boolean
  adminPasswordLength: number
  wakeGpuChoice: GPUChoice
  totalBudgetCu: number
  idleTimeoutMinutes: number
  contextLengthK: number
  reasoningEffort: ReasoningEffort
  apiAccessKey: string
  hfToken: string

  // Google Colab Account & Bridge
  cliLoggedIn: boolean
  accountEmail: string
  officialCuBalance: number | null
  officialBurnRate: number | null
  activeVmCount: number
  wsKeepaliveConnected: boolean
  showOAuthCodeInput: boolean
  oauthAuthUrl: string
  isWakingColab: boolean
  isReleasingColab: boolean

  // Remote Cloud Telemetry & Runtime
  isConnected: boolean
  gpuName: string
  vramUsedGb: number
  vramTotalGb: number
  vramFreeGb: number
  ramUsedGb: number
  ramTotalGb: number
  ramFreeGb: number
  diskUsedGb: number
  diskTotalGb: number
  diskFreeGb: number
  shmTotalGb: number
  shmFreeGb: number
  driveTotalGb: number
  driveFreeGb: number
  drivePersisted: boolean
  vramHistoryPct: number[]
  ramHistoryPct: number[]
  diskHistoryPct: number[]
  uptimeSeconds: number
  cuBurnRatePerHour: number
  sessionCuUsed: number
  idleRemainingSeconds: number
  apiRequestCount: number

  // Models & VRAM
  customModels: OpenModelSpec[]
  selectedModelId: string
  taskModeId: string
  selectedPrecision: string
  selectedOffload: string
  modelFiles: ModelFileItem[]
  downloadedCount: number
  totalCount: number
  allDownloaded: boolean
  totalSizeGb: number
  isDownloadingWeights: boolean
  isLoadingModel: boolean
  modelTaskProgress: number
  loadedModelIds: string[]
  loadedModelsDetail: LoadedModelSummary[]
  loadedContextLength: number
  currentModelName: string

  // Generation & Sampling Parameters
  visualPrompt: string
  soundscapePrompt: string
  musicPrompt: string
  negativePrompt: string
  selectedVideoRes: ResolutionOption
  selectedImageRes: ResolutionOption
  numFrames: number
  inferenceSteps: number
  seed: number
  randomizeSeed: boolean
  batchCount: number
  denoisingStrength: number
  enableThinking: boolean
  maxNewTokens: number
  temperature: number
  topP: number
  presencePenalty: number

  isGenerating: boolean
  progressValue: number
  currentJobElapsed: number

  // ComfyUI State
  comfyRunning: boolean
  comfyStarting: boolean
  comfySyncingDrive: boolean
  comfyDownloadingWeight: boolean
  comfyInstallingPackId: string
  comfyProgress: number
  comfyStatusMessage: string
  comfyPublicUrl: string
  comfyQueueRunning: number
  comfyQueuePending: number
  comfyPersistenceLabel: string
  comfyCustomNodesCount: number
  comfyModelsCount: number
  comfyWorkflowsCount: number
  comfyUnloadOthersOnStart: boolean
  comfyRecentOutputs: ComfyOutputMediaItem[]
  comfyPresetPacks: ComfyPresetPackItem[]

  // Chat, Logs & Local Gallery
  chatHistory: ChatTurnItem[]
  statusMessage: string
  liveConsoleLines: string[]
  localMediaItems: LocalMediaItem[]
  selectedMediaFilename: string | null

  // Actions
  bootstrap: () => Promise<void>
  loginWeb: (password: string) => Promise<string | null>
  logoutWeb: () => Promise<void>
  showToast: (msg: string) => void
  appendConsoleLine: (line: string) => void
  clearConsole: () => void

  // Preference setters
  toggleDarkMode: () => Promise<void>
  toggleLanguage: () => Promise<void>
  setMaskServerUrl: (enabled: boolean) => Promise<void>
  setCombinedChartMode: (combined: boolean) => Promise<void>
  setAutoDownloadBrowser: (enabled: boolean) => Promise<void>
  setWakeGpuChoice: (gpu: GPUChoice) => Promise<void>
  setHfToken: (token: string) => Promise<void>
  setShowRightLog: (show: boolean) => void
  openOnboarding: (step?: number) => void
  closeOnboarding: () => Promise<void>
  setShowCustomHFModal: (show: boolean) => void

  // Server connection & Bridge
  saveServerConnection: (url: string, adminPassword?: string) => Promise<void>
  refreshBridgeAccount: () => Promise<void>
  startGoogleOAuth: (switching?: boolean) => Promise<void>
  submitOAuthCode: (code: string) => Promise<void>
  cancelOAuthInput: () => void
  logoutGoogle: () => Promise<void>
  wakeColabHeadless: () => Promise<void>
  disconnectAllColab: () => Promise<void>
  checkColabStatus: (silent?: boolean) => Promise<void>

  // Model Center
  selectModel: (modelId: string) => Promise<void>
  setTaskMode: (modeId: string) => void
  setSelectedOffload: (offload: string) => void
  downloadModelWeights: () => Promise<void>
  loadModelToVram: () => Promise<void>
  unloadModelFromVram: (modelId?: string) => Promise<void>
  registerCustomHFModel: (
    repoId: string,
    includePattern: string,
    displayName: string,
    modality: string,
    autoDownload?: boolean,
  ) => Promise<void>
  removeCustomHFModel: (modelId: string) => Promise<void>

  // Remote config
  setIdleTimeoutMinutes: (minutes: number) => Promise<void>
  setContextLengthK: (kVal: number) => Promise<void>
  setReasoningEffort: (effort: ReasoningEffort) => Promise<void>
  regenerateApiKey: () => Promise<void>
  updateApiAccessKey: (key: string) => Promise<void>

  // Prompts & Sampling
  setField: <K extends keyof StudioState>(key: K, value: StudioState[K]) => void
  setEnableThinking: (enabled: boolean) => void
  clearChatHistory: () => void
  startGeneration: (firstFrameB64?: string | null, lastFrameB64?: string | null, previewUrl?: string) => Promise<void>
  cancelGeneration: () => Promise<void>

  // ComfyUI
  setComfyUnloadOthers: (val: boolean) => void
  startComfyUI: (forceRestart?: boolean) => Promise<void>
  stopComfyUI: () => Promise<void>
  freeComfyVram: () => Promise<void>
  syncComfyDrive: () => Promise<void>
  downloadComfyWeight: (urlOrRepo: string, filename: string, subfolder: string) => Promise<void>
  installComfyPack: (packId: string) => Promise<void>
  pullComfyMedia: (item: ComfyOutputMediaItem) => Promise<void>

  // Local Gallery
  refreshLocalMedia: (autoSelectFirst?: boolean) => Promise<void>
  selectLocalMedia: (filename: string | null) => void
  deleteLocalMedia: (filename: string) => Promise<void>
}

export function getAllModels(customModels: OpenModelSpec[]): OpenModelSpec[] {
  return [...OPEN_MODEL_CATALOG, ...customModels]
}

export function findModelSpec(modelId: string, customModels: OpenModelSpec[]): OpenModelSpec {
  return getAllModels(customModels).find((m) => m.id === modelId) || OPEN_MODEL_CATALOG[0]
}

function applyDarkClass(dark: boolean) {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', dark)
  }
}

export const useStudioStore = create<StudioState>((set, get) => {
  const applySettings = (s: PublicSettings) => {
    const customSpecs = Array.isArray(s.customModels)
      ? s.customModels
          .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !!x.id && !!x.repo_id)
          .map(customDictToModelSpec)
      : []
    applyDarkClass(!!s.darkMode)
    set({
      language: s.language === 'en' ? 'en' : 'zh',
      darkMode: !!s.darkMode,
      maskServerUrl: !!s.maskServerURL,
      colabServerUrl: s.colabServerURL || '',
      hasAdminPassword: !!s.hasAdminPassword,
      adminPasswordLength: s.adminPasswordLength || 0,
      wakeGpuChoice: s.wakeGPUChoiceV2 || 'G4',
      totalBudgetCu: Number(s.totalBudgetCU ?? 2000),
      idleTimeoutMinutes: Number(s.idleTimeoutMinutes ?? 30),
      contextLengthK: Number(s.qwenContextLengthK ?? 32),
      reasoningEffort: s.reasoningEffort || 'medium',
      apiAccessKey: s.apiAccessKey || '',
      hasSeenOnboarding: !!s.hasSeenOnboardingGuide_v1,
      combinedChartMode: !!s.combinedTelemetryChartMode,
      hfToken: s.hfToken || '',
      customModels: customSpecs,
      autoDownloadBrowser: !!s.autoDownloadBrowser,
      mediaDir: s.mediaDir || '',
      version: s.version || '1.1.0',
      unprotectedPublicBind: !!s.unprotectedPublicBind,
    })
  }

  const resetRemoteState = (message?: string) => {
    const lang = get().language
    remoteContextSynced = false
    remoteIdleSynced = false
    remoteApiKeySynced = false
    set({
      isConnected: false,
      gpuName: tr(lang, '尚未连接云端 GPU', 'Cloud GPU Not Connected'),
      vramUsedGb: 0,
      vramTotalGb: 0,
      vramFreeGb: 0,
      ramUsedGb: 0,
      ramTotalGb: 0,
      ramFreeGb: 0,
      diskUsedGb: 0,
      diskTotalGb: 0,
      diskFreeGb: 0,
      shmTotalGb: 0,
      shmFreeGb: 0,
      driveTotalGb: 0,
      driveFreeGb: 0,
      drivePersisted: false,
      vramHistoryPct: [],
      ramHistoryPct: [],
      diskHistoryPct: [],
      loadedModelIds: [],
      loadedModelsDetail: [],
      isDownloadingWeights: false,
      isLoadingModel: false,
      isGenerating: false,
      comfyRunning: false,
      comfyStarting: false,
      comfyPublicUrl: '',
      cuBurnRatePerHour: 0,
      ...(message ? { statusMessage: stripEmoji(maskUrlDisplay(message, get().maskServerUrl)) } : {}),
    })
  }

  const applyTelemetrySnapshot = (tel: Record<string, unknown>) => {
    const st = get()
    const now = Date.now() / 1000
    const nextVramUsed = tel.vram_used_gb !== undefined ? Number(tel.vram_used_gb) : st.vramUsedGb
    const nextVramTotal = tel.vram_total_gb !== undefined ? Number(tel.vram_total_gb) : st.vramTotalGb
    const nextRamUsed = tel.ram_used_gb !== undefined ? Number(tel.ram_used_gb) : st.ramUsedGb
    const nextRamTotal = tel.ram_total_gb !== undefined ? Number(tel.ram_total_gb) : st.ramTotalGb
    const nextDiskUsed = tel.disk_used_gb !== undefined ? Number(tel.disk_used_gb) : st.diskUsedGb
    const nextDiskTotal = tel.disk_total_gb !== undefined ? Number(tel.disk_total_gb) : st.diskTotalGb

    const shouldPush = now - lastTelemetryTs >= 0.85
    if (shouldPush) lastTelemetryTs = now

    set({
      gpuName: tel.gpu_name ? stripEmoji(String(tel.gpu_name)) : st.gpuName,
      vramUsedGb: nextVramUsed,
      vramTotalGb: nextVramTotal,
      vramFreeGb: tel.vram_free_gb !== undefined ? Number(tel.vram_free_gb) : st.vramFreeGb,
      ramUsedGb: nextRamUsed,
      ramTotalGb: nextRamTotal,
      ramFreeGb: tel.ram_free_gb !== undefined ? Number(tel.ram_free_gb) : st.ramFreeGb,
      diskUsedGb: nextDiskUsed,
      diskTotalGb: nextDiskTotal,
      diskFreeGb: tel.disk_free_gb !== undefined ? Number(tel.disk_free_gb) : st.diskFreeGb,
      shmTotalGb: tel.shm_total_gb !== undefined ? Number(tel.shm_total_gb) : st.shmTotalGb,
      shmFreeGb: tel.shm_free_gb !== undefined ? Number(tel.shm_free_gb) : st.shmFreeGb,
      driveTotalGb: tel.drive_total_gb !== undefined ? Number(tel.drive_total_gb) : st.driveTotalGb,
      driveFreeGb: tel.drive_free_gb !== undefined ? Number(tel.drive_free_gb) : st.driveFreeGb,
      cuBurnRatePerHour:
        tel.cu_burn_rate_per_hour !== undefined ? Number(tel.cu_burn_rate_per_hour) : st.cuBurnRatePerHour,
      ...(shouldPush
        ? {
            vramHistoryPct: pushHistory(st.vramHistoryPct, nextVramUsed, nextVramTotal),
            ramHistoryPct: pushHistory(st.ramHistoryPct, nextRamUsed, nextRamTotal),
            diskHistoryPct: pushHistory(st.diskHistoryPct, nextDiskUsed, nextDiskTotal),
          }
        : {}),
    })
  }

  const applyStatusResponse = (d: Record<string, unknown>, updateStatusMsg = false) => {
    consecutiveStatusFailures = 0
    const st = get()
    const wasConnected = st.isConnected
    const lang = st.language

    // Merge remote custom models
    let nextCustomModels = st.customModels
    if (Array.isArray(d.custom_models)) {
      const byId = new Map<string, OpenModelSpec>(st.customModels.map((m) => [m.id, m]))
      const remoteIds: string[] = []
      for (const raw of d.custom_models) {
        if (raw && typeof raw === 'object' && (raw as Record<string, unknown>).id && (raw as Record<string, unknown>).repo_id) {
          const spec = customDictToModelSpec(raw as Record<string, unknown>)
          byId.set(spec.id, spec)
          remoteIds.push(spec.id)
        }
      }
      const ordered = [...remoteIds, ...st.customModels.map((m) => m.id).filter((id) => !remoteIds.includes(id))]
      nextCustomModels = ordered.map((id) => byId.get(id)!).filter(Boolean)
    }

    let nextLoadedIds = st.loadedModelIds
    if (Array.isArray(d.loaded_model_ids)) {
      nextLoadedIds = d.loaded_model_ids.map(String)
    } else if (d.loaded_model_id) {
      nextLoadedIds = [String(d.loaded_model_id)]
    } else if (d.any_model_loaded === false) {
      nextLoadedIds = []
    }

    let nextLoadedDetail = st.loadedModelsDetail
    if (Array.isArray(d.loaded_models_detail)) {
      nextLoadedDetail = d.loaded_models_detail.map((raw) => {
        const item = raw as Record<string, unknown>
        const id = String(item.id || '')
        const spec = findModelSpec(id, nextCustomModels)
        return {
          id,
          name: spec.id === id ? (lang === 'en' ? spec.nameEn : spec.nameZh) : stripEmoji(String(item.name || id)),
          mode: item.mode ? stripEmoji(String(item.mode)) : null,
          vram_gb: item.vram_gb !== undefined && item.vram_gb !== null ? Number(item.vram_gb) : null,
          context_length: item.context_length !== undefined && item.context_length !== null ? Number(item.context_length) : null,
        }
      })
    }

    const respModel = d.selected_model_id ? String(d.selected_model_id) : ''
    let nextFiles = st.modelFiles
    let nextDownloadedCount = st.downloadedCount
    let nextTotalCount = st.totalCount
    let nextAllDownloaded = st.allDownloaded
    if ((!respModel || respModel === st.selectedModelId) && Array.isArray(d.files)) {
      nextFiles = d.files.map((f) => {
        const fo = f as Record<string, unknown>
        return {
          name: String(fo.name || ''),
          desc: fo.desc ? String(fo.desc) : null,
          exists: Boolean(fo.exists),
          size_gb: Number(fo.size_gb || 0),
        }
      })
      nextDownloadedCount =
        d.downloaded_count !== undefined ? Number(d.downloaded_count) : nextFiles.filter((f) => f.exists).length
      nextTotalCount = d.total_count !== undefined ? Number(d.total_count) : nextFiles.length
      nextAllDownloaded =
        d.all_downloaded !== undefined
          ? Boolean(d.all_downloaded)
          : nextTotalCount > 0 && nextDownloadedCount >= nextTotalCount
    }

    let nextConsole = st.liveConsoleLines
    if (Array.isArray(d.console_lines) && d.console_lines.length > 0) {
      const cleaned = d.console_lines
        .map((ln) => stripEmoji(maskUrlDisplay(String(ln), st.maskServerUrl)))
        .filter((ln) => ln.trim().length > 0)
      if (cleaned.length > 0) {
        nextConsole = cleaned.slice(-400)
      }
    }

    const comfy = (d.comfyui && typeof d.comfyui === 'object' ? d.comfyui : null) as ComfyStatusPayload | null
    const nextVramUsed = d.vram_used_gb !== undefined ? Number(d.vram_used_gb) : st.vramUsedGb
    const nextVramTotal = d.vram_total_gb !== undefined ? Number(d.vram_total_gb) : st.vramTotalGb
    const nextRamUsed = d.ram_used_gb !== undefined ? Number(d.ram_used_gb) : st.ramUsedGb
    const nextRamTotal = d.ram_total_gb !== undefined ? Number(d.ram_total_gb) : st.ramTotalGb
    const nextDiskUsed = d.disk_used_gb !== undefined ? Number(d.disk_used_gb) : st.diskUsedGb
    const nextDiskTotal = d.disk_total_gb !== undefined ? Number(d.disk_total_gb) : st.diskTotalGb

    const nextGpuName = d.gpu_name ? stripEmoji(String(d.gpu_name)) : st.gpuName
    let nextStatusMsg = st.statusMessage
    const isDl = d.is_downloading !== undefined ? Boolean(d.is_downloading) : st.isDownloadingWeights
    const isLoad = d.is_loading_vram !== undefined ? Boolean(d.is_loading_vram) : st.isLoadingModel

    if (d.action_message) {
      nextStatusMsg = localizeServerText(lang, stripEmoji(maskUrlDisplay(String(d.action_message), st.maskServerUrl)))
    } else if (d.task_message && (isDl || isLoad)) {
      nextStatusMsg = localizeServerText(lang, stripEmoji(maskUrlDisplay(String(d.task_message), st.maskServerUrl)))
    } else if (updateStatusMsg && d.message) {
      nextStatusMsg = localizeServerText(lang, stripEmoji(maskUrlDisplay(String(d.message), st.maskServerUrl)))
    } else if (!wasConnected) {
      nextStatusMsg = tr(lang, `已连接云端 ${nextGpuName}！`, `Connected to cloud ${nextGpuName}!`)
    }

    const now = Date.now() / 1000
    const shouldPush = !wasConnected || now - lastTelemetryTs >= 0.85
    if (shouldPush) lastTelemetryTs = now

    set({
      isConnected: true,
      gpuName: nextGpuName,
      vramUsedGb: nextVramUsed,
      vramTotalGb: nextVramTotal,
      vramFreeGb: d.vram_free_gb !== undefined ? Number(d.vram_free_gb) : st.vramFreeGb,
      ramUsedGb: nextRamUsed,
      ramTotalGb: nextRamTotal,
      ramFreeGb: d.ram_free_gb !== undefined ? Number(d.ram_free_gb) : st.ramFreeGb,
      diskUsedGb: nextDiskUsed,
      diskTotalGb: nextDiskTotal,
      diskFreeGb: d.disk_free_gb !== undefined ? Number(d.disk_free_gb) : st.diskFreeGb,
      shmTotalGb: d.shm_total_gb !== undefined ? Number(d.shm_total_gb) : st.shmTotalGb,
      shmFreeGb: d.shm_free_gb !== undefined ? Number(d.shm_free_gb) : st.shmFreeGb,
      driveTotalGb: d.drive_total_gb !== undefined ? Number(d.drive_total_gb) : st.driveTotalGb,
      driveFreeGb: d.drive_free_gb !== undefined ? Number(d.drive_free_gb) : st.driveFreeGb,
      drivePersisted:
        d.drive_persisted !== undefined
          ? Boolean(d.drive_persisted) || Boolean(comfy?.drive_persisted)
          : st.drivePersisted || Boolean(comfy?.drive_persisted),
      cuBurnRatePerHour:
        d.cu_burn_rate_per_hour !== undefined ? Number(d.cu_burn_rate_per_hour) : st.cuBurnRatePerHour,
      sessionCuUsed: d.session_cu_used !== undefined ? Number(d.session_cu_used) : st.sessionCuUsed,
      totalSizeGb: d.total_size_gb !== undefined ? Number(d.total_size_gb) : st.totalSizeGb,
      modelTaskProgress: d.task_progress !== undefined ? Number(d.task_progress) : st.modelTaskProgress,
      uptimeSeconds: d.uptime_seconds !== undefined ? Number(d.uptime_seconds) : st.uptimeSeconds,
      idleRemainingSeconds:
        d.idle_remaining_seconds !== undefined ? Number(d.idle_remaining_seconds) : st.idleRemainingSeconds,
      apiRequestCount: d.api_request_count !== undefined ? Number(d.api_request_count) : st.apiRequestCount,
      loadedContextLength:
        d.loaded_context_length !== undefined ? Number(d.loaded_context_length) : st.loadedContextLength,
      currentModelName: d.current_model ? stripEmoji(String(d.current_model)) : st.currentModelName,
      customModels: nextCustomModels,
      loadedModelIds: nextLoadedIds,
      loadedModelsDetail: nextLoadedDetail,
      modelFiles: nextFiles,
      downloadedCount: nextDownloadedCount,
      totalCount: nextTotalCount,
      allDownloaded: nextAllDownloaded,
      isDownloadingWeights: isDl,
      isLoadingModel: isLoad,
      liveConsoleLines: nextConsole,
      statusMessage: nextStatusMsg,
      ...(shouldPush
        ? {
            vramHistoryPct: pushHistory(st.vramHistoryPct, nextVramUsed, nextVramTotal),
            ramHistoryPct: pushHistory(st.ramHistoryPct, nextRamUsed, nextRamTotal),
            diskHistoryPct: pushHistory(st.diskHistoryPct, nextDiskUsed, nextDiskTotal),
          }
        : {}),
      ...(comfy
        ? {
            comfyRunning: Boolean(comfy.is_running),
            comfyStarting: Boolean(comfy.is_starting),
            comfySyncingDrive: Boolean(comfy.is_syncing_drive),
            comfyDownloadingWeight: Boolean(comfy.is_downloading_weight),
            comfyInstallingPackId: String(comfy.installing_pack_id || ''),
            comfyProgress: Number(comfy.progress || 0),
            comfyStatusMessage: comfy.status_message
              ? localizeServerText(lang, stripEmoji(maskUrlDisplay(String(comfy.status_message), st.maskServerUrl)))
              : st.comfyStatusMessage,
            comfyPublicUrl: comfy.public_url !== undefined ? String(comfy.public_url || '') : st.comfyPublicUrl,
            comfyQueueRunning: Number(comfy.queue_running || 0),
            comfyQueuePending: Number(comfy.queue_pending || 0),
            comfyPersistenceLabel: comfy.persistence_label
              ? localizeServerText(lang, stripEmoji(String(comfy.persistence_label)))
              : st.comfyPersistenceLabel,
            comfyCustomNodesCount: Number(comfy.custom_nodes_count || 0),
            comfyModelsCount: Number(comfy.models_count || 0),
            comfyWorkflowsCount: Number(comfy.workflows_count || 0),
            comfyRecentOutputs: Array.isArray(comfy.recent_outputs) ? comfy.recent_outputs : st.comfyRecentOutputs,
            comfyPresetPacks:
              Array.isArray(comfy.preset_packs) && comfy.preset_packs.length > 0
                ? comfy.preset_packs
                : st.comfyPresetPacks,
          }
        : {}),
    })

    // One-time config syncs upon connecting
    if (!remoteContextSynced) {
      remoteContextSynced = true
      const desiredCtx = get().contextLengthK * 1024
      if (d.context_length !== desiredCtx) {
        void api.vmConfigContext(desiredCtx).catch(() => {})
      }
    }
    if (!remoteIdleSynced) {
      remoteIdleSynced = true
      if (d.idle_timeout_minutes !== get().idleTimeoutMinutes) {
        void api.vmConfigIdle(get().idleTimeoutMinutes).catch(() => {})
      }
    }
    if (!d.api_key_configured && !remoteApiKeySynced && get().apiAccessKey) {
      remoteApiKeySynced = true
      void api.vmConfigApiKey(get().apiAccessKey, true).catch(() => {})
    }
  }

  const attachWakeStream = () => {
    if (wakeEventSource) {
      wakeEventSource.close()
      wakeEventSource = null
    }
    const es = new EventSource('/api/bridge/wake/stream', { withCredentials: true })
    wakeEventSource = es

    es.onmessage = (evt) => {
      try {
        const ev = JSON.parse(evt.data) as Record<string, unknown>
        const st = get()
        const lang = st.language

        if (ev.type === 'snapshot') {
          const logs = Array.isArray(ev.logs) ? (ev.logs as string[]) : []
          if (logs.length > 0) {
            const mapped = logs.map((l) => localizeServerText(lang, stripEmoji(maskUrlDisplay(l, st.maskServerUrl))))
            set({
              isWakingColab: Boolean(ev.is_waking),
              liveConsoleLines: [...st.liveConsoleLines, ...mapped].slice(-400),
            })
          } else {
            set({ isWakingColab: Boolean(ev.is_waking) })
          }
        } else if (ev.type === 'log') {
          const msg = localizeServerText(lang, stripEmoji(maskUrlDisplay(String(ev.message || ''), st.maskServerUrl)))
          if (msg) {
            get().appendConsoleLine(msg)
            set({ statusMessage: msg })
          }
        } else if (ev.type === 'url') {
          const url = String(ev.url || '')
          set({
            colabServerUrl: url,
            hasAdminPassword: true,
            statusMessage: tr(
              lang,
              `云端 ${st.wakeGpuChoice} 实例已唤醒就绪，正在同步模型状态...`,
              `Cloud ${st.wakeGpuChoice} runtime is online! Syncing model status...`,
            ),
          })
          get().appendConsoleLine(
            tr(
              lang,
              `成功获取云端隧道地址: ${maskUrlDisplay(url, st.maskServerUrl)}`,
              `Tunnel URL acquired: ${maskUrlDisplay(url, st.maskServerUrl)}`,
            ),
          )
        } else if (ev.type === 'error') {
          const err = localizeServerText(lang, stripEmoji(String(ev.message || '')))
          const msg = tr(lang, `唤醒失败: ${err}`, `Wake failed: ${err}`)
          get().appendConsoleLine(msg)
          set({ statusMessage: msg })
        } else if (ev.type === 'done') {
          es.close()
          if (wakeEventSource === es) wakeEventSource = null
          set({ isWakingColab: false })
          void get().refreshBridgeAccount()
          if (get().colabServerUrl) {
            void get().checkColabStatus(false)
          }
        }
      } catch {
        // Ignore malformed SSE keepalive frames
      }
    }

    es.onerror = () => {
      es.close()
      if (wakeEventSource === es) wakeEventSource = null
      set({ isWakingColab: false })
    }
  }

  const startBackgroundTimers = () => {
    if (bgTimerId !== null) window.clearInterval(bgTimerId)
    bgTimerId = window.setInterval(() => {
      const st = get()
      if (!st.webAuthenticated) return
      tickCounter += 1

      if (st.isConnected) {
        if (!st.isGenerating) {
          void st.checkColabStatus(true)
        } else if (tickCounter % 6 === 0) {
          void st.checkColabStatus(true)
        }
      } else if (st.colabServerUrl && st.hasAdminPassword && tickCounter % 4 === 0) {
        void st.checkColabStatus(true)
      }

      if (tickCounter % 20 === 0 && st.cliLoggedIn && !st.isWakingColab) {
        void st.refreshBridgeAccount()
      }
    }, 2500)
  }

  const startElapsedTimer = () => {
    if (elapsedTimerId !== null) window.clearInterval(elapsedTimerId)
    elapsedTimerId = window.setInterval(() => {
      const st = get()
      if (!st.isGenerating) {
        if (elapsedTimerId !== null) {
          window.clearInterval(elapsedTimerId)
          elapsedTimerId = null
        }
        return
      }
      const localEl = (Date.now() - jobStartTs) / 1000
      if (localEl > st.currentJobElapsed) {
        set({ currentJobElapsed: localEl })
      }
    }, 250)
  }

  return {
    authChecked: false,
    webAuthRequired: false,
    webAuthenticated: false,
    unprotectedPublicBind: false,
    version: '1.1.0',
    mediaDir: '',

    language: 'zh',
    darkMode: false,
    maskServerUrl: false,
    combinedChartMode: false,
    hasSeenOnboarding: false,
    autoDownloadBrowser: false,
    showOnboarding: false,
    onboardingStep: 0,
    showCustomHFModal: false,
    showRightLog: true,
    toastMessage: null,

    colabServerUrl: '',
    hasAdminPassword: false,
    adminPasswordLength: 0,
    wakeGpuChoice: 'G4',
    totalBudgetCu: 2000,
    idleTimeoutMinutes: 30,
    contextLengthK: 32,
    reasoningEffort: 'medium',
    apiAccessKey: '',
    hfToken: '',

    cliLoggedIn: false,
    accountEmail: '',
    officialCuBalance: null,
    officialBurnRate: null,
    activeVmCount: 0,
    wsKeepaliveConnected: false,
    showOAuthCodeInput: false,
    oauthAuthUrl: '',
    isWakingColab: false,
    isReleasingColab: false,

    isConnected: false,
    gpuName: '尚未连接云端 GPU',
    vramUsedGb: 0,
    vramTotalGb: 0,
    vramFreeGb: 0,
    ramUsedGb: 0,
    ramTotalGb: 0,
    ramFreeGb: 0,
    diskUsedGb: 0,
    diskTotalGb: 0,
    diskFreeGb: 0,
    shmTotalGb: 0,
    shmFreeGb: 0,
    driveTotalGb: 0,
    driveFreeGb: 0,
    drivePersisted: false,
    vramHistoryPct: [],
    ramHistoryPct: [],
    diskHistoryPct: [],
    uptimeSeconds: 0,
    cuBurnRatePerHour: 0,
    sessionCuUsed: 0,
    idleRemainingSeconds: 1800,
    apiRequestCount: 0,

    customModels: [],
    selectedModelId: 'minimax_h3',
    taskModeId: 't2va',
    selectedPrecision: 'bf16',
    selectedOffload: 'disk',
    modelFiles: OPEN_MODEL_CATALOG[0].defaultFiles.map((f) => ({ ...f })),
    downloadedCount: 0,
    totalCount: OPEN_MODEL_CATALOG[0].defaultFiles.length,
    allDownloaded: false,
    totalSizeGb: 0,
    isDownloadingWeights: false,
    isLoadingModel: false,
    modelTaskProgress: 0,
    loadedModelIds: [],
    loadedModelsDetail: [],
    loadedContextLength: 32768,
    currentModelName: '',

    visualPrompt: PRESET_TEMPLATES[0].visualZh,
    soundscapePrompt: PRESET_TEMPLATES[0].soundscape || '',
    musicPrompt: PRESET_TEMPLATES[0].music || '',
    negativePrompt: '',
    selectedVideoRes: VIDEO_RESOLUTIONS[0],
    selectedImageRes: IMAGE_RESOLUTIONS[0],
    numFrames: 124,
    inferenceSteps: 35,
    seed: 42,
    randomizeSeed: true,
    batchCount: 1,
    denoisingStrength: 0.7,
    enableThinking: true,
    maxNewTokens: 16384,
    temperature: 1.0,
    topP: 0.95,
    presencePenalty: 0.0,

    isGenerating: false,
    progressValue: 0,
    currentJobElapsed: 0,

    comfyRunning: false,
    comfyStarting: false,
    comfySyncingDrive: false,
    comfyDownloadingWeight: false,
    comfyInstallingPackId: '',
    comfyProgress: 0,
    comfyStatusMessage: '云端 ComfyUI 尚未启动',
    comfyPublicUrl: '',
    comfyQueueRunning: 0,
    comfyQueuePending: 0,
    comfyPersistenceLabel: 'Google Drive 自动软链持久化',
    comfyCustomNodesCount: 0,
    comfyModelsCount: 0,
    comfyWorkflowsCount: 0,
    comfyUnloadOthersOnStart: false,
    comfyRecentOutputs: [],
    comfyPresetPacks: DEFAULT_COMFY_PRESET_PACKS,

    chatHistory: [],
    statusMessage: '就绪：请先绑定 Google 账号并唤醒 G4 实例，或粘贴已有隧道链接连接。',
    liveConsoleLines: ['EasyColab Web 工作台已就绪。'],
    localMediaItems: [],
    selectedMediaFilename: null,

    bootstrap: async () => {
      try {
        const auth = await api.getWebAuthStatus()
        set({
          authChecked: true,
          webAuthRequired: auth.auth_required,
          webAuthenticated: auth.authenticated,
          unprotectedPublicBind: auth.unprotected_public_bind,
        })
        if (!auth.authenticated) return

        const settings = await api.getSettings()
        applySettings(settings)
        const lang = settings.language === 'en' ? 'en' : 'zh'
        set({
          liveConsoleLines: [
            tr(lang, 'EasyColab Web 工作台已就绪。', 'EasyColab Web Studio is ready.'),
            tr(
              lang,
              `服务端成片自动保存目录: ${settings.mediaDir}`,
              `Server auto-save media directory: ${settings.mediaDir}`,
            ),
          ],
          statusMessage: tr(
            lang,
            '就绪：请先绑定 Google 账号并唤醒 G4 实例，或粘贴已有隧道链接连接。',
            'Ready: Bind your Google account and wake a G4 runtime, or paste an existing tunnel URL.',
          ),
          showOnboarding: !settings.hasSeenOnboardingGuide_v1,
        })

        await Promise.all([get().refreshLocalMedia(true), get().refreshBridgeAccount()])

        // Resume active wake stream if page was refreshed mid-wake
        try {
          const wakeSt = await api.getBridgeWakeState()
          if (wakeSt.is_waking) {
            set({ isWakingColab: true })
            attachWakeStream()
          }
        } catch {
          // ignore
        }

        if (get().colabServerUrl && get().hasAdminPassword) {
          void get().checkColabStatus(true)
        }
        startBackgroundTimers()
      } catch (err) {
        set({
          authChecked: true,
          statusMessage: err instanceof Error ? err.message : 'Failed to initialize EasyColab Web',
        })
      }
    },

    loginWeb: async (password: string) => {
      try {
        await api.webLogin(password)
        set({ webAuthenticated: true })
        await get().bootstrap()
        return null
      } catch (err) {
        return err instanceof Error ? err.message : 'Login failed'
      }
    },

    logoutWeb: async () => {
      await api.webLogout().catch(() => {})
      if (bgTimerId !== null) window.clearInterval(bgTimerId)
      set({ webAuthenticated: false })
    },

    showToast: (msg: string) => {
      set({ toastMessage: msg })
      window.setTimeout(() => {
        if (get().toastMessage === msg) set({ toastMessage: null })
      }, 2800)
    },

    appendConsoleLine: (line: string) => {
      const clean = stripEmoji(maskUrlDisplay(line, get().maskServerUrl))
      if (!clean) return
      set((s) => ({ liveConsoleLines: [...s.liveConsoleLines, clean].slice(-400) }))
    },

    clearConsole: () => {
      const lang = get().language
      set({
        liveConsoleLines: [
          tr(lang, '已清空历史输出，正在监听云端实时日志...', 'Console cleared. Listening for live cloud logs...'),
        ],
      })
    },

    toggleDarkMode: async () => {
      const next = !get().darkMode
      applyDarkClass(next)
      set({ darkMode: next })
      await api.updateSettings({ darkMode: next }).catch(() => {})
    },

    toggleLanguage: async () => {
      const next: Language = get().language === 'en' ? 'zh' : 'en'
      set({ language: next })
      if (!get().isConnected) {
        set({ gpuName: tr(next, '尚未连接云端 GPU', 'Cloud GPU Not Connected') })
      }
      await api.updateSettings({ language: next }).catch(() => {})
    },

    setMaskServerUrl: async (enabled: boolean) => {
      set({ maskServerUrl: enabled })
      await api.updateSettings({ maskServerURL: enabled }).catch(() => {})
    },

    setCombinedChartMode: async (combined: boolean) => {
      set({ combinedChartMode: combined })
      await api.updateSettings({ combinedTelemetryChartMode: combined }).catch(() => {})
    },

    setAutoDownloadBrowser: async (enabled: boolean) => {
      set({ autoDownloadBrowser: enabled })
      await api.updateSettings({ autoDownloadBrowser: enabled }).catch(() => {})
    },

    setWakeGpuChoice: async (gpu: GPUChoice) => {
      set({ wakeGpuChoice: gpu })
      await api.updateSettings({ wakeGPUChoiceV2: gpu }).catch(() => {})
    },

    setHfToken: async (token: string) => {
      set({ hfToken: token })
      await api.updateSettings({ hfToken: token }).catch(() => {})
    },

    setShowRightLog: (show: boolean) => set({ showRightLog: show }),

    openOnboarding: (step = 0) => set({ showOnboarding: true, onboardingStep: step }),

    closeOnboarding: async () => {
      set({ showOnboarding: false, hasSeenOnboarding: true })
      await api.updateSettings({ hasSeenOnboardingGuide_v1: true }).catch(() => {})
    },

    setShowCustomHFModal: (show: boolean) => set({ showCustomHFModal: show }),

    saveServerConnection: async (url: string, adminPassword?: string) => {
      const cleaned = url.trim().replace(/\/+$/, '')
      const updated = await api.updateSettings({ colabServerURL: cleaned })
      applySettings(updated)
      if (cleaned && adminPassword && adminPassword.trim()) {
        const afterPw = await api.setAdminPassword(cleaned, adminPassword.trim())
        applySettings(afterPw)
      }
      remoteApiKeySynced = false
      remoteContextSynced = false
      remoteIdleSynced = false
      if (cleaned) {
        await get().checkColabStatus(false)
      } else {
        resetRemoteState()
      }
    },

    refreshBridgeAccount: async () => {
      try {
        const data = await api.getBridgeAuthStatus()
        const logged = Boolean(data.logged_in)
        set((s) => ({
          cliLoggedIn: logged,
          accountEmail: data.email || (logged ? s.accountEmail : ''),
          officialCuBalance: data.paid_balance ?? (logged ? s.officialCuBalance : null),
          officialBurnRate: data.burn_rate_hourly ?? (logged ? s.officialBurnRate : null),
          activeVmCount: data.active_assignments ?? 0,
          wsKeepaliveConnected: Boolean(data.ws_connected),
        }))
        if (logged && (data.active_assignments ?? 0) === 0 && !get().isConnected && get().loadedModelIds.length > 0) {
          resetRemoteState(tr(get().language, '云端实例已释放，本地状态已同步归零。', 'Cloud runtime released; local state reset.'))
        }
      } catch {
        // Silent background account poll error
      }
    },

    startGoogleOAuth: async (switching = false) => {
      const lang = get().language
      set({ statusMessage: tr(lang, '正在生成 Google OAuth 安全授权链接...', 'Generating Google OAuth authorization URL...') })
      try {
        const data = await api.getBridgeAuthUrl()
        if (data.ok && data.auth_url) {
          const tip = switching
            ? tr(lang, '已打开 Google 账号选择页，授权后请复制授权码粘贴至下方输入框。', 'Opened Google account switcher. Paste the authorization code below.')
            : tr(lang, '已打开 Google 授权页，请登录并复制授权码粘贴至下方输入框。', 'Opened Google sign-in. Authorize and paste the code below.')
          set({ showOAuthCodeInput: true, oauthAuthUrl: data.auth_url, statusMessage: tip })
          get().appendConsoleLine(tip)
          window.open(data.auth_url, '_blank', 'noopener,noreferrer')
        } else {
          const msg = tr(lang, `获取授权链接失败：${data.error || ''}`, `Failed to get OAuth URL: ${data.error || ''}`)
          set({ statusMessage: msg })
          get().appendConsoleLine(msg)
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        set({ statusMessage: msg })
        get().appendConsoleLine(msg)
      }
    },

    submitOAuthCode: async (code: string) => {
      const lang = get().language
      const trimmed = code.trim()
      if (!trimmed) {
        set({ statusMessage: tr(lang, '请先粘贴浏览器中显示的 Google 授权码。', 'Please paste the Google authorization code first.') })
        return
      }
      set({ statusMessage: tr(lang, '正在验证授权码并同步 Google Colab 算力账户...', 'Verifying authorization code & syncing Google Colab account...') })
      try {
        const data = await api.submitBridgeAuthCode(trimmed)
        if (data.logged_in) {
          const settings = await api.getSettings()
          applySettings(settings)
          set({
            cliLoggedIn: true,
            accountEmail: data.email || '',
            officialCuBalance: data.paid_balance ?? null,
            officialBurnRate: data.burn_rate_hourly ?? null,
            activeVmCount: data.active_assignments ?? 0,
            showOAuthCodeInput: false,
            oauthAuthUrl: '',
            statusMessage: tr(
              lang,
              `Google 账号绑定成功！现在可一键唤醒 ${get().wakeGpuChoice} 实例。`,
              `Google account bound! Ready to wake ${get().wakeGpuChoice} runtime in 1 click.`,
            ),
          })
          get().appendConsoleLine(get().statusMessage)
          get().showToast(tr(lang, 'Google 账号绑定成功', 'Google account bound'))
        } else {
          const err = data.error || tr(lang, '授权码无效或已过期', 'Invalid or expired authorization code')
          const msg = tr(lang, `绑定失败：${err}`, `Binding failed: ${err}`)
          set({ statusMessage: msg })
          get().appendConsoleLine(msg)
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        set({ statusMessage: msg })
        get().appendConsoleLine(msg)
      }
    },

    cancelOAuthInput: () => set({ showOAuthCodeInput: false, oauthAuthUrl: '' }),

    logoutGoogle: async () => {
      const lang = get().language
      await api.bridgeLogout().catch(() => {})
      set({
        cliLoggedIn: false,
        accountEmail: '',
        officialCuBalance: null,
        officialBurnRate: null,
        activeVmCount: 0,
        wsKeepaliveConnected: false,
        showOAuthCodeInput: false,
        colabServerUrl: '',
        hasAdminPassword: false,
      })
      resetRemoteState(tr(lang, '已退出当前 Google 账号。', 'Signed out of Google account.'))
    },

    wakeColabHeadless: async () => {
      const st = get()
      const lang = st.language
      if (st.isWakingColab) return
      if (!st.cliLoggedIn) {
        set({ statusMessage: tr(lang, '请先点击「绑定」授权登录 Google 账号。', "Please click 'Bind' to sign in with Google first.") })
        return
      }
      const gpu = st.wakeGpuChoice
      set({
        isWakingColab: true,
        statusMessage: tr(
          lang,
          `正在唤醒 Google Colab ${gpu} 实例并自动部署多模型服务端...`,
          `Waking Google Colab ${gpu} runtime & deploying multi-model server...`,
        ),
      })
      get().appendConsoleLine(tr(lang, `─── 开始无网页唤醒 Colab ${gpu} 实例 ───`, `─── Starting Headless Wake for Colab ${gpu} Runtime ───`))
      try {
        const res = await api.startBridgeWake(gpu)
        if (!res.ok) {
          set({ isWakingColab: false, statusMessage: res.error || 'Wake failed' })
          return
        }
        attachWakeStream()
      } catch (err) {
        set({ isWakingColab: false, statusMessage: err instanceof Error ? err.message : String(err) })
      }
    },

    disconnectAllColab: async () => {
      const st = get()
      const lang = st.language
      if (st.isReleasingColab) return
      activeGenToken = crypto.randomUUID()
      set({
        isReleasingColab: true,
        isGenerating: false,
        statusMessage: tr(lang, '正在同步云盘数据并彻底销毁所有运行中的 Colab GPU 实例...', 'Syncing Google Drive & terminating all active Colab GPU runtimes...'),
      })
      get().appendConsoleLine(tr(lang, '─── 正在断开并释放全部云端 GPU 实例 ───', '─── Disconnecting & Releasing All Cloud GPU Runtimes ───'))
      try {
        const data = await api.bridgeStopAll()
        const msg = localizeServerText(
          lang,
          stripEmoji(data.message || data.error || tr(lang, '已释放全部云端实例。', 'All cloud runtimes released.')),
        )
        set({
          isReleasingColab: false,
          colabServerUrl: '',
          hasAdminPassword: false,
          officialCuBalance: data.paid_balance ?? get().officialCuBalance,
          officialBurnRate: Number(data.burn_rate_hourly || 0),
          activeVmCount: Number(data.active_assignments || 0),
          wsKeepaliveConnected: false,
        })
        resetRemoteState(msg)
        get().appendConsoleLine(msg)
        get().showToast(tr(lang, '已释放全部云端实例', 'All runtimes released'))
      } catch (err) {
        set({
          isReleasingColab: false,
          statusMessage: err instanceof Error ? err.message : String(err),
        })
      }
    },

    checkColabStatus: async (silent = false) => {
      const st = get()
      const lang = st.language
      if (!st.colabServerUrl) {
        if (!silent) {
          set({
            statusMessage: tr(
              lang,
              '请先输入 https://xxxx.gradio.live 服务地址，或点击「唤醒实例并部署」。',
              "Please enter a https://xxxx.gradio.live URL or click 'Wake & Deploy'.",
            ),
          })
        }
        return
      }
      if (silent && statusCheckInflight) return
      statusCheckInflight = true
      try {
        const payload = await api.vmStatus(st.selectedModelId)
        applyStatusResponse(payload, !silent)
      } catch (err) {
        consecutiveStatusFailures += 1
        const is404 = err instanceof ApiError && err.status === 404
        const is401 = err instanceof ApiError && err.status === 401
        const limit = st.isGenerating ? 8 : 5
        if (is401) {
          resetRemoteState(
            tr(lang, '管理密码无效或未配置，请核对管理密码或重新唤醒部署。', 'Invalid or missing management password. Check password or Wake & Deploy.'),
          )
        } else if (!silent || consecutiveStatusFailures >= (is404 ? 4 : limit)) {
          resetRemoteState(
            is404
              ? tr(lang, '云端隧道地址已失效或实例已释放，请重新唤醒部署。', 'Cloud tunnel expired or runtime terminated. Please wake & deploy again.')
              : tr(
                  lang,
                  `无法连接云端隧道：${err instanceof Error ? err.message : String(err)}`,
                  `Cannot reach cloud tunnel: ${err instanceof Error ? err.message : String(err)}`,
                ),
          )
        }
      } finally {
        statusCheckInflight = false
      }
    },

    selectModel: async (modelId: string) => {
      const st = get()
      const spec = findModelSpec(modelId, st.customModels)
      set({
        selectedModelId: spec.id,
        taskModeId: spec.modes[0]?.id || 't2va',
        inferenceSteps: spec.defaultSteps,
        modelFiles: spec.defaultFiles.map((f) => ({ ...f })),
        downloadedCount: spec.defaultFiles.filter((f) => f.exists).length,
        totalCount: spec.defaultFiles.length,
        allDownloaded: false,
      })
      if (st.isConnected && spec.modality !== 'comfyui') {
        try {
          const payload: Record<string, unknown> = { model_id: spec.id }
          if (spec.isCustom) {
            payload.repo_id = spec.repoId
            payload.custom_name = spec.nameZh
            payload.include_pattern = spec.includePattern || ''
            payload.modality = spec.modality
            payload.hf_token = st.hfToken.trim()
          }
          const data = await api.vmSelectModel(payload)
          applyStatusResponse(data, true)
        } catch {
          // ignore
        }
      } else if (st.isConnected) {
        void get().checkColabStatus(true)
      }
    },

    setTaskMode: (modeId: string) => set({ taskModeId: modeId }),
    setSelectedOffload: (offload: string) => set({ selectedOffload: offload }),

    downloadModelWeights: async () => {
      const st = get()
      const lang = st.language
      if (!st.isConnected) {
        set({ statusMessage: tr(lang, '请先连接或唤醒 Colab 云端实例。', 'Please connect or wake a Colab runtime first.') })
        return
      }
      const spec = findModelSpec(st.selectedModelId, st.customModels)
      set({
        isDownloadingWeights: true,
        modelTaskProgress: 0.01,
        statusMessage: tr(
          lang,
          `正在云端启动 8 线程极速下载 ${lang === 'en' ? spec.nameEn : spec.nameZh} 权重...`,
          `Starting 8-thread cloud download for ${spec.nameEn} weights...`,
        ),
      })
      try {
        const payload: Record<string, unknown> = { model_id: spec.id, hf_token: st.hfToken.trim() }
        if (spec.isCustom) {
          payload.repo_id = spec.repoId
          payload.custom_name = spec.nameZh
          payload.include_pattern = spec.includePattern || ''
          payload.modality = spec.modality
        }
        const data = await api.vmDownloadModel(payload)
        applyStatusResponse(data, true)
        while (true) {
          await new Promise((r) => setTimeout(r, 1500))
          const sdata = await api.vmStatus(spec.id)
          applyStatusResponse(sdata, true)
          if (!sdata.is_downloading) break
        }
      } catch (err) {
        const msg = tr(
          lang,
          `下载权重请求异常：${err instanceof Error ? err.message : String(err)}`,
          `Weight download error: ${err instanceof Error ? err.message : String(err)}`,
        )
        set({ statusMessage: msg })
        get().appendConsoleLine(msg)
      } finally {
        set({ isDownloadingWeights: false })
      }
    },

    loadModelToVram: async () => {
      const st = get()
      const lang = st.language
      if (!st.isConnected) {
        set({ statusMessage: tr(lang, '请先连接或唤醒 Colab 云端实例。', 'Please connect or wake a Colab runtime first.') })
        return
      }
      if (!st.allDownloaded) {
        set({ statusMessage: tr(lang, '请先点击「下载权重」将模型分片拉取到云盘/实例磁盘。', "Please click 'Download Weights' first.") })
        return
      }
      const spec = findModelSpec(st.selectedModelId, st.customModels)
      set({
        isLoadingModel: true,
        modelTaskProgress: 0.05,
        statusMessage: tr(
          lang,
          `正在将 ${lang === 'en' ? spec.nameEn : spec.nameZh} 装载至云端 GPU 显存...`,
          `Loading ${spec.nameEn} into cloud GPU VRAM...`,
        ),
      })
      try {
        const payload: Record<string, unknown> = {
          model_id: spec.id,
          precision_mode: st.selectedPrecision,
          offload_mode: st.selectedOffload,
          context_length: st.contextLengthK * 1024,
          hf_token: st.hfToken.trim(),
        }
        if (spec.isCustom) {
          payload.repo_id = spec.repoId
          payload.custom_name = spec.nameZh
          payload.include_pattern = spec.includePattern || ''
          payload.modality = spec.modality
        }
        const data = await api.vmLoadModel(payload)
        applyStatusResponse(data, true)
        while (true) {
          await new Promise((r) => setTimeout(r, 1500))
          const sdata = await api.vmStatus(spec.id)
          applyStatusResponse(sdata, true)
          if (!sdata.is_loading_vram) break
        }
      } catch (err) {
        const msg = tr(
          lang,
          `装载显存请求异常：${err instanceof Error ? err.message : String(err)}`,
          `Load to VRAM error: ${err instanceof Error ? err.message : String(err)}`,
        )
        set({ statusMessage: msg })
        get().appendConsoleLine(msg)
      } finally {
        set({ isLoadingModel: false })
      }
    },

    unloadModelFromVram: async (modelId?: string) => {
      const st = get()
      const lang = st.language
      const target = modelId || st.selectedModelId
      set({ statusMessage: tr(lang, '正在从 GPU 显存卸载模型并回收缓存...', 'Unloading model from GPU VRAM...') })
      try {
        if (st.isConnected) {
          const data = await api.vmUnloadModel(target)
          applyStatusResponse(data, true)
          return
        }
      } catch {
        // fallback clear
      }
      set((s) => ({
        loadedModelIds: target === 'all' ? [] : s.loadedModelIds.filter((id) => id !== target),
        loadedModelsDetail: target === 'all' ? [] : s.loadedModelsDetail.filter((m) => m.id !== target),
      }))
    },

    registerCustomHFModel: async (repoId, includePattern, displayName, modality, autoDownload = false) => {
      const st = get()
      const lang = st.language
      let cleaned = repoId.trim()
      for (const prefix of ['https://huggingface.co/', 'http://huggingface.co/', 'https://hf.co/', 'huggingface.co/', 'hf.co/']) {
        if (cleaned.toLowerCase().startsWith(prefix)) {
          cleaned = cleaned.slice(prefix.length)
          break
        }
      }
      const parts = cleaned.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean)
      if (parts.length < 2) {
        set({
          statusMessage: tr(
            lang,
            '请输入合法的 HuggingFace 仓库地址（格式：作者/仓库名）',
            'Enter a valid HuggingFace Repo ID (owner/repo)',
          ),
        })
        return
      }
      const cleanRepo = `${parts[0]}/${parts[1]}`
      const inc = includePattern.trim()
      const disp = displayName.trim()
      const modPref = modality.trim() || 'auto'

      const persistCustomList = async (specs: OpenModelSpec[]) => {
        const serialized = specs.map((s) => ({
          id: s.id,
          name: s.nameZh,
          repo_id: s.repoId,
          include_pattern: s.includePattern || '',
          modality: s.modality,
          category: s.summaryZh,
          approx_size_gb: s.approxSizeGb,
          is_custom: true,
        }))
        await api.updateSettings({ customModels: serialized }).catch(() => {})
      }

      if (st.isConnected) {
        try {
          const data = await api.vmRegisterCustomModel({
            repo_id: cleanRepo,
            include_pattern: inc,
            custom_name: disp,
            display_name: disp,
            modality: modPref,
            modality_hint: modPref,
            hf_token: st.hfToken.trim(),
          })
          applyStatusResponse(data, true)
          const reg = data.registered_model as Record<string, unknown> | undefined
          if (reg && reg.id) {
            const spec = customDictToModelSpec(reg)
            const nextList = [...get().customModels.filter((m) => m.id !== spec.id), spec]
            set({ customModels: nextList })
            await persistCustomList(nextList)
            await get().selectModel(spec.id)
            if (autoDownload) void get().downloadModelWeights()
            return
          }
        } catch {
          // Fall through to offline registration
        }
      }

      // Offline registration fallback
      const slug = `${cleanRepo}${inc ? '_' + inc : ''}`.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
      const modelId = `custom_${slug.slice(0, 40)}`
      let resolvedMod = modPref
      if (resolvedMod === 'auto') {
        const low = `${cleanRepo} ${inc}`.toLowerCase()
        resolvedMod = /video|wan|ltx|minimax|hunyuan/.test(low)
          ? 'video_audio'
          : /flux|image|sdxl|z-image/.test(low)
            ? 'image'
            : 'llm_vlm'
      }
      const shortName = cleanRepo.split('/').pop() || cleanRepo
      const finalName = disp || (inc ? `${shortName} (${inc})` : shortName)
      const archGuess =
        cleanRepo.toLowerCase().includes('gguf') || inc.toLowerCase().includes('.gguf')
          ? 'gguf'
          : resolvedMod === 'image'
            ? 'diffusers_image'
            : 'transformers'
      const spec = customDictToModelSpec({
        id: modelId,
        name: finalName,
        repo_id: cleanRepo,
        include_pattern: inc,
        modality: resolvedMod,
        pipeline_arch: archGuess,
        category: `自定义 HuggingFace 仓库 (${cleanRepo})`,
        approx_size_gb: 0,
        is_custom: true,
      })
      const nextList = [...get().customModels.filter((m) => m.id !== spec.id), spec]
      set({
        customModels: nextList,
        statusMessage: tr(
          lang,
          `已添加自定义模型「${finalName}」(${cleanRepo})，连接 Colab 后即可并发拉取。`,
          `Added custom model '${finalName}' (${cleanRepo}). Connect to Colab to download weights.`,
        ),
      })
      await persistCustomList(nextList)
      await get().selectModel(spec.id)
    },

    removeCustomHFModel: async (modelId: string) => {
      const nextList = get().customModels.filter((m) => m.id !== modelId)
      set({ customModels: nextList })
      if (get().selectedModelId === modelId) {
        await get().selectModel(OPEN_MODEL_CATALOG[0].id)
      }
      await api
        .updateSettings({
          customModels: nextList.map((s) => ({
            id: s.id,
            name: s.nameZh,
            repo_id: s.repoId,
            include_pattern: s.includePattern || '',
            modality: s.modality,
            category: s.summaryZh,
            approx_size_gb: s.approxSizeGb,
            is_custom: true,
          })),
        })
        .catch(() => {})
      if (get().isConnected) {
        await api.vmRemoveCustomModel(modelId).then((d) => applyStatusResponse(d, true)).catch(() => {})
      }
    },

    setIdleTimeoutMinutes: async (minutes: number) => {
      set({ idleTimeoutMinutes: minutes })
      await api.updateSettings({ idleTimeoutMinutes: minutes }).catch(() => {})
      if (get().isConnected) {
        await api.vmConfigIdle(minutes).then((d) => applyStatusResponse(d, false)).catch(() => {})
      }
    },

    setContextLengthK: async (kVal: number) => {
      const clamped = Math.max(4, Math.min(256, Math.round(kVal)))
      set({ contextLengthK: clamped })
      await api.updateSettings({ qwenContextLengthK: clamped }).catch(() => {})
      if (get().isConnected) {
        await api.vmConfigContext(clamped * 1024).then((d) => applyStatusResponse(d, false)).catch(() => {})
      }
    },

    setReasoningEffort: async (effort: ReasoningEffort) => {
      set({ reasoningEffort: effort })
      await api.updateSettings({ reasoningEffort: effort }).catch(() => {})
    },

    regenerateApiKey: async () => {
      const lang = get().language
      const updated = await api.regenerateApiKey()
      applySettings(updated)
      set({ statusMessage: tr(lang, '已生成新的随机 API Key。', 'Generated a new random API Key.') })
      if (get().isConnected) {
        await api.vmConfigApiKey(updated.apiAccessKey, false).then((d) => applyStatusResponse(d, false)).catch(() => {})
      }
    },

    updateApiAccessKey: async (key: string) => {
      const trimmed = key.trim()
      if (!trimmed) return
      const updated = await api.updateSettings({ apiAccessKey: trimmed })
      applySettings(updated)
      if (get().isConnected) {
        await api.vmConfigApiKey(trimmed, false).then((d) => applyStatusResponse(d, false)).catch(() => {})
      }
      get().showToast(tr(get().language, '推理 API Key 已同步', 'Inference API Key synced'))
    },

    setField: (key, value) => set({ [key]: value } as Partial<StudioState>),

    setEnableThinking: (enabled: boolean) => {
      set(
        enabled
          ? { enableThinking: true, temperature: 1.0, topP: 0.95, presencePenalty: 0.0 }
          : { enableThinking: false, temperature: 0.7, topP: 0.8, presencePenalty: 1.5 },
      )
    },

    clearChatHistory: () => set({ chatHistory: [] }),

    startGeneration: async (firstFrameB64, lastFrameB64, previewUrl) => {
      const st = get()
      const lang = st.language
      if (st.isGenerating) return

      const spec = findModelSpec(st.selectedModelId, st.customModels)
      const prompt = st.visualPrompt.trim()
      if (!prompt) {
        set({ statusMessage: tr(lang, '请先输入提示词或对话内容。', 'Please enter a prompt or message first.') })
        return
      }
      if (st.taskModeId === 'fl2va' && !firstFrameB64 && !lastFrameB64) {
        set({ statusMessage: tr(lang, '「首尾帧生视频」模式请至少上传起始首帧或结束尾帧参考图。', 'First/Last-Frame mode requires at least one reference frame.') })
        return
      }
      if (st.taskModeId === 'i2i_edit' && !firstFrameB64 && !lastFrameB64) {
        set({ statusMessage: tr(lang, '指令修图/重绘模式请至少上传一张参考原图。', 'Image Edit mode requires at least one reference image.') })
        return
      }
      if (!st.isConnected) {
        set({ statusMessage: tr(lang, '尚未连接云端 Colab 服务，请先唤醒或连接实例。', 'Not connected to Colab server. Wake or connect first.') })
        return
      }
      if (!st.loadedModelIds.includes(spec.id)) {
        set({
          statusMessage: tr(
            lang,
            `请先在左侧模型中心点击「加载到显存」装载 ${spec.nameZh}。`,
            `Please click 'Load to VRAM' in Model Center to load ${spec.nameEn} first.`,
          ),
        })
        return
      }

      const token = crypto.randomUUID()
      activeGenToken = token
      jobStartTs = Date.now()
      startElapsedTimer()

      const isLlm = spec.modality === 'llm_vlm'
      const width = spec.modality === 'image' ? st.selectedImageRes.width : st.selectedVideoRes.width
      const height = spec.modality === 'image' ? st.selectedImageRes.height : st.selectedVideoRes.height

      let assistantTurnId: string | null = null
      let chatMessagesPayload: Array<{ role: string; content: string }> | undefined

      if (isLlm) {
        const userTurn: ChatTurnItem = {
          turnId: crypto.randomUUID(),
          role: 'user',
          content: prompt,
          hasImage: Boolean(firstFrameB64 || lastFrameB64) && st.taskModeId === 'vlm',
          imagePreviewUrl: previewUrl,
        }
        const assistantTurn: ChatTurnItem = {
          turnId: crypto.randomUUID(),
          role: 'assistant',
          content: '',
          thinking: '',
        }
        assistantTurnId = assistantTurn.turnId
        const nextHistory = [...st.chatHistory, userTurn, assistantTurn]
        chatMessagesPayload = [...st.chatHistory, userTurn].map((t) => ({ role: t.role, content: t.content }))
        set({ chatHistory: nextHistory, visualPrompt: '' })
      }

      const payload: Record<string, unknown> = {
        model_id: spec.id,
        task_mode: st.taskModeId,
        visual_prompt: prompt,
        negative_prompt: st.negativePrompt,
        soundscape_prompt: st.soundscapePrompt,
        music_prompt: st.musicPrompt,
        width,
        height,
        num_frames: snapVideoFrames(st.numFrames),
        num_inference_steps: st.inferenceSteps,
        fps: 24,
        seed: st.seed,
        randomize_seed: st.randomizeSeed,
        batch_count: isLlm ? 1 : st.batchCount,
        denoising_strength: st.denoisingStrength,
        enable_thinking: st.enableThinking,
        max_new_tokens: st.maxNewTokens,
        context_length: st.contextLengthK * 1024,
        temperature: st.temperature,
        top_p: st.topP,
        top_k: 20,
        min_p: 0.0,
        presence_penalty: st.presencePenalty,
        repeat_penalty: 1.0,
        reasoning_effort: st.reasoningEffort,
      }
      if (chatMessagesPayload) payload.chat_messages = chatMessagesPayload
      if (['fl2va', 'i2v', 'i2i_edit', 'vlm'].includes(st.taskModeId)) {
        if (firstFrameB64) payload.first_frame_base64 = firstFrameB64
        if (lastFrameB64) payload.last_frame_base64 = lastFrameB64
      }

      set({
        isGenerating: true,
        progressValue: 0.01,
        currentJobElapsed: 0,
        statusMessage: tr(
          lang,
          `正在向云端提交 ${spec.nameZh} 推理任务...`,
          `Submitting ${spec.nameEn} inference job to cloud...`,
        ),
      })

      try {
        const job = await api.vmGenerate(payload)
        if (job.status === 'failed') {
          const msg = localizeServerText(lang, stripEmoji(String(job.message || tr(lang, '任务提交失败', 'Failed to submit job'))))
          if (assistantTurnId) {
            set((s) => ({
              chatHistory: s.chatHistory.map((t) => (t.turnId === assistantTurnId ? { ...t, content: msg } : t)),
            }))
          }
          set({ isGenerating: false, progressValue: 0, statusMessage: msg })
          return
        }

        const jobId = String(job.job_id || '')
        const pollMs = isLlm ? 600 : 1000
        let consecutive404 = 0
        let consecutiveErr = 0
        const downloadedNames = new Set<string>()

        while (activeGenToken === token) {
          await new Promise((r) => setTimeout(r, pollMs))
          if (activeGenToken !== token) return

          let j: Record<string, unknown>
          try {
            j = await api.vmJobStatus(jobId)
            consecutive404 = 0
            consecutiveErr = 0
          } catch (err) {
            if (err instanceof ApiError && err.status === 404) {
              consecutive404 += 1
              if (consecutive404 >= 5) {
                resetRemoteState(
                  tr(lang, '云端推理进程已中断（可能因显存溢出或实例释放），请重新唤醒实例。', 'Cloud inference interrupted (OOM or runtime release).'),
                )
                return
              }
              continue
            }
            consecutiveErr += 1
            if (consecutiveErr >= 12) {
              set({
                isGenerating: false,
                statusMessage: tr(lang, '轮询云端任务多次失败，请检查网络连接。', 'Polling cloud job failed repeatedly.'),
              })
              return
            }
            continue
          }

          if (j.telemetry && typeof j.telemetry === 'object') {
            applyTelemetrySnapshot(j.telemetry as Record<string, unknown>)
          }

          // Progressive auto-save generated media to web_server local media directory
          const newlySaved: LocalMediaItem[] = []
          const completedList = Array.isArray(j.completed_videos) ? (j.completed_videos as Record<string, unknown>[]) : []
          for (const item of completedList) {
            const fname = String(item.filename || '')
            const vurl = String(item.video_url || '')
            const el = item.elapsed !== undefined && item.elapsed !== null ? Number(item.elapsed) : null
            if (fname && vurl && !downloadedNames.has(fname)) {
              try {
                const res = await api.saveVmMedia(vurl, fname, el)
                downloadedNames.add(fname)
                newlySaved.push(res.item)
              } catch {
                // Retry on next poll or final completion
              }
            }
          }

          const status = String(j.status || '')
          if (status === 'completed') {
            const fname = String(j.filename || '')
            const vurl = String(j.video_url || '')
            const el = j.elapsed !== undefined && j.elapsed !== null ? Number(j.elapsed) : null
            if (fname && vurl && !downloadedNames.has(fname)) {
              try {
                const res = await api.saveVmMedia(vurl, fname, el)
                downloadedNames.add(fname)
                newlySaved.push(res.item)
              } catch {
                // ignore
              }
            }
          }

          if (activeGenToken !== token) return

          const rawProg = Number(j.progress || 0)
          const patch: Partial<StudioState> = {}
          if (status !== 'completed') patch.progressValue = Math.min(0.98, Math.max(0, rawProg))
          if (j.message) {
            patch.statusMessage = localizeServerText(lang, stripEmoji(maskUrlDisplay(String(j.message), get().maskServerUrl)))
          }
          if (j.elapsed !== undefined && j.elapsed !== null) {
            patch.currentJobElapsed = Math.max(get().currentJobElapsed, Number(j.elapsed))
          }
          if (j.seed !== undefined && j.seed !== null) patch.seed = Number(j.seed)
          if (Array.isArray(j.console_lines) && j.console_lines.length > 0) {
            patch.liveConsoleLines = j.console_lines
              .map((ln) => stripEmoji(maskUrlDisplay(String(ln), get().maskServerUrl)))
              .filter((ln) => ln.trim().length > 0)
              .slice(-400)
          }
          set(patch)

          if (assistantTurnId) {
            set((s) => ({
              chatHistory: s.chatHistory.map((t) =>
                t.turnId === assistantTurnId
                  ? {
                      ...t,
                      thinking: j.thinking_output !== undefined ? String(j.thinking_output) : t.thinking,
                      content: j.text_output !== undefined ? String(j.text_output) : t.content,
                    }
                  : t,
              ),
            }))
          }

          if (newlySaved.length > 0) {
            await get().refreshLocalMedia(false)
            const latest = newlySaved[newlySaved.length - 1]
            set({ selectedMediaFilename: latest.filename })
            if (get().autoDownloadBrowser) {
              triggerBrowserDownload(latest.url, latest.filename)
            }
          }

          if (status === 'completed') {
            set({ isGenerating: false, progressValue: 1 })
            void get().checkColabStatus(true)
            return
          }
          if (status === 'failed') {
            const msg = localizeServerText(lang, stripEmoji(String(j.message || tr(lang, '云端推理失败', 'Cloud inference failed'))))
            if (assistantTurnId) {
              set((s) => ({
                chatHistory: s.chatHistory.map((t) =>
                  t.turnId === assistantTurnId && !t.content ? { ...t, content: msg } : t,
                ),
              }))
            }
            set({ isGenerating: false, progressValue: 0, statusMessage: msg })
            return
          }
        }
      } catch (err) {
        const msg = tr(
          lang,
          `提交推理任务失败：${err instanceof Error ? err.message : String(err)}`,
          `Failed to submit inference job: ${err instanceof Error ? err.message : String(err)}`,
        )
        if (assistantTurnId) {
          set((s) => ({
            chatHistory: s.chatHistory.map((t) => (t.turnId === assistantTurnId ? { ...t, content: msg } : t)),
          }))
        }
        set({ isGenerating: false, progressValue: 0, statusMessage: msg })
      }
    },

    cancelGeneration: async () => {
      const lang = get().language
      activeGenToken = crypto.randomUUID()
      set((s) => ({
        isGenerating: false,
        progressValue: 0,
        statusMessage: tr(lang, '已发送停止信号，正在中断云端 GPU 当前采样任务...', 'Stop signal sent. Interrupting active cloud GPU job...'),
        liveConsoleLines: s.liveConsoleLines.filter((ln) => !ln.includes('实时下载/采样进度流')),
      }))
      if (get().isConnected) {
        await api.vmCancel().catch(() => {})
      }
    },

    setComfyUnloadOthers: (val: boolean) => set({ comfyUnloadOthersOnStart: val }),

    startComfyUI: async (forceRestart = false) => {
      const st = get()
      const lang = st.language
      if (!st.isConnected) {
        set({ statusMessage: tr(lang, '请先连接或唤醒 Colab 云端实例。', 'Please connect or wake a Colab runtime first.') })
        return
      }
      set({
        comfyStarting: true,
        statusMessage: tr(lang, '正在云端部署启动 ComfyUI 节点画布与 Cloudflare 加密隧道...', 'Deploying ComfyUI node canvas & Cloudflare HTTPS tunnel...'),
      })
      try {
        const data = await api.vmComfyStart(st.comfyUnloadOthersOnStart, forceRestart)
        applyStatusResponse(data, true)
        for (let i = 0; i < 180; i++) {
          await new Promise((r) => setTimeout(r, 1500))
          const sdata = await api.vmStatus(get().selectedModelId)
          applyStatusResponse(sdata, false)
          const comfy = sdata.comfyui as ComfyStatusPayload | undefined
          if (comfy?.is_running && comfy.public_url && !comfy.is_starting) break
        }
      } catch (err) {
        set({ statusMessage: err instanceof Error ? err.message : String(err) })
      } finally {
        set({ comfyStarting: false })
      }
    },

    stopComfyUI: async () => {
      const lang = get().language
      if (!get().isConnected) return
      set({ statusMessage: tr(lang, '正在同步工作流至云盘并停止 ComfyUI 服务...', 'Syncing workflows to Google Drive and stopping ComfyUI...') })
      try {
        const data = await api.vmComfyStop()
        applyStatusResponse(data, true)
      } catch (err) {
        set({ statusMessage: err instanceof Error ? err.message : String(err) })
      }
    },

    freeComfyVram: async () => {
      if (!get().isConnected) return
      try {
        const data = await api.vmComfyFreeVram()
        applyStatusResponse(data, true)
      } catch (err) {
        set({ statusMessage: err instanceof Error ? err.message : String(err) })
      }
    },

    syncComfyDrive: async () => {
      const lang = get().language
      if (!get().isConnected) return
      set({
        comfySyncingDrive: true,
        statusMessage: tr(lang, '正在将 ComfyUI 自定义节点、模型与工作流双向同步至 Google Drive...', 'Syncing ComfyUI nodes, models & workflows to Google Drive...'),
      })
      try {
        const data = await api.vmComfySyncDrive()
        applyStatusResponse(data, true)
      } catch (err) {
        set({ statusMessage: err instanceof Error ? err.message : String(err) })
      } finally {
        set({ comfySyncingDrive: false })
      }
    },

    downloadComfyWeight: async (urlOrRepo, filename, subfolder) => {
      const st = get()
      const lang = st.language
      if (!urlOrRepo.trim()) {
        set({ statusMessage: tr(lang, '请先填写模型直链 URL 或 HuggingFace Repo ID。', 'Enter a direct model URL or Hugging Face Repo ID first.') })
        return
      }
      if (!st.isConnected) {
        set({ statusMessage: tr(lang, '请先连接或唤醒 Colab 云端实例。', 'Please connect or wake a Colab runtime first.') })
        return
      }
      set({
        comfyDownloadingWeight: true,
        statusMessage: tr(lang, `正在 8 线程极速下载权重至 ComfyUI/models/${subfolder}...`, `8-thread downloading weights to ComfyUI/models/${subfolder}...`),
      })
      try {
        const data = await api.vmComfyDownloadWeight({
          url_or_repo: urlOrRepo.trim(),
          filename: filename.trim(),
          subfolder,
          hf_token: st.hfToken.trim(),
        })
        applyStatusResponse(data, true)
        while (true) {
          await new Promise((r) => setTimeout(r, 1500))
          const sdata = await api.vmStatus(get().selectedModelId)
          applyStatusResponse(sdata, false)
          const comfy = sdata.comfyui as ComfyStatusPayload | undefined
          if (!comfy?.is_downloading_weight) break
        }
      } catch (err) {
        set({ statusMessage: err instanceof Error ? err.message : String(err) })
      } finally {
        set({ comfyDownloadingWeight: false })
      }
    },

    installComfyPack: async (packId: string) => {
      const st = get()
      const lang = st.language
      if (!st.isConnected) {
        set({ statusMessage: tr(lang, '请先连接或唤醒 Colab 云端实例。', 'Please connect or wake a Colab runtime first.') })
        return
      }
      set({
        comfyInstallingPackId: packId,
        statusMessage: tr(lang, '正在云端一键配齐预置工作流模型包并写入全中文节点模板...', 'Installing preset workflow pack & generating guided templates...'),
      })
      try {
        const data = await api.vmComfyInstallPack({
          pack_id: packId,
          auto_start: true,
          hf_token: st.hfToken.trim(),
        })
        applyStatusResponse(data, true)
        for (let i = 0; i < 600; i++) {
          await new Promise((r) => setTimeout(r, 1500))
          const sdata = await api.vmStatus(get().selectedModelId)
          applyStatusResponse(sdata, false)
          const comfy = sdata.comfyui as ComfyStatusPayload | undefined
          const busy = Boolean(comfy?.is_downloading_weight || comfy?.installing_pack_id || comfy?.is_starting)
          if (!busy) break
        }
      } catch (err) {
        set({ statusMessage: err instanceof Error ? err.message : String(err) })
      } finally {
        set({ comfyInstallingPackId: '' })
      }
    },

    pullComfyMedia: async (item: ComfyOutputMediaItem) => {
      const lang = get().language
      set({ statusMessage: tr(lang, `正在从云端 ComfyUI 回传成片 ${item.filename}...`, `Pulling ${item.filename} from cloud ComfyUI...`) })
      try {
        const res = await api.pullComfyMedia(item.rel_path, item.filename)
        await get().refreshLocalMedia(false)
        set({
          selectedMediaFilename: res.item.filename,
          statusMessage: tr(lang, `已回传保存至服务端目录：${res.item.filename}`, `Saved to server folder: ${res.item.filename}`),
        })
        get().showToast(tr(lang, `已保存 ${res.item.filename}`, `Saved ${res.item.filename}`))
        if (get().autoDownloadBrowser) {
          triggerBrowserDownload(res.item.url, res.item.filename)
        }
      } catch (err) {
        set({ statusMessage: err instanceof Error ? err.message : String(err) })
      }
    },

    refreshLocalMedia: async (autoSelectFirst = false) => {
      try {
        const data = await api.listLocalMedia()
        set((s) => ({
          mediaDir: data.media_dir || s.mediaDir,
          localMediaItems: data.items,
          selectedMediaFilename:
            autoSelectFirst && !s.selectedMediaFilename && data.items.length > 0
              ? data.items[0].filename
              : s.selectedMediaFilename && data.items.some((i) => i.filename === s.selectedMediaFilename)
                ? s.selectedMediaFilename
                : data.items[0]?.filename ?? null,
        }))
      } catch {
        // ignore
      }
    },

    selectLocalMedia: (filename: string | null) => set({ selectedMediaFilename: filename }),

    deleteLocalMedia: async (filename: string) => {
      await api.deleteLocalMedia(filename)
      await get().refreshLocalMedia(true)
      get().showToast(tr(get().language, `已删除 ${filename}`, `Deleted ${filename}`))
    },
  }
})
