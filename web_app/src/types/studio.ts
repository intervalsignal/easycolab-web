export type Language = 'zh' | 'en'

export type ModelModality = 'video_audio' | 'video' | 'image' | 'llm_vlm' | 'comfyui'

export type GPUChoice = 'G4' | 'H100' | 'A100' | 'L4' | 'T4'

export type ReasoningEffort = 'low' | 'medium' | 'high' | 'xhigh'

export interface TaskModeItem {
  id: string
  titleZh: string
  titleEn: string
  subtitleZh: string
  subtitleEn: string
}

export interface ModelFileItem {
  name: string
  desc?: string | null
  descEn?: string | null
  exists: boolean
  size_gb: number
}

export interface OpenModelSpec {
  id: string
  nameZh: string
  nameEn: string
  repoId: string
  badgeZh: string
  badgeEn: string
  summaryZh: string
  summaryEn: string
  approxSizeGb: number
  modality: ModelModality
  defaultSteps: number
  modes: TaskModeItem[]
  defaultFiles: ModelFileItem[]
  includePattern?: string
  isCustom?: boolean
}

export interface ResolutionOption {
  id: string
  labelZh: string
  labelEn: string
  width: number
  height: number
}

export interface PresetTemplate {
  modality: ModelModality
  titleZh: string
  titleEn: string
  visualZh: string
  visualEn?: string
  soundscape?: string
  music?: string
}

export interface LoadedModelSummary {
  id: string
  name: string
  mode?: string | null
  vram_gb?: number | null
  context_length?: number | null
}

export interface ComfyOutputMediaItem {
  rel_path: string
  filename: string
  media_type: string
  size_mb: number
  mtime: number
}

export interface ComfyPresetPackItem {
  id: string
  title: string
  badge: string
  scenario: string
  approx_size_gb: number
  workflows: string[]
  installed_models: number
  total_models: number
  workflows_installed: boolean
  ready: boolean
}

export interface ComfyStatusPayload {
  is_running?: boolean
  is_starting?: boolean
  is_syncing_drive?: boolean
  is_downloading_weight?: boolean
  installing_pack_id?: string
  progress?: number
  status_message?: string
  public_url?: string
  queue_running?: number
  queue_pending?: number
  persistence_label?: string
  drive_persisted?: boolean
  custom_nodes_count?: number
  models_count?: number
  workflows_count?: number
  recent_outputs?: ComfyOutputMediaItem[]
  preset_packs?: ComfyPresetPackItem[]
}

export interface LocalMediaItem {
  filename: string
  is_image: boolean
  size_bytes: number
  created_ts: number
  elapsed_seconds?: number | null
  url: string
}

export interface ChatTurnItem {
  turnId: string
  role: 'user' | 'assistant'
  content: string
  thinking?: string
  hasImage?: boolean
  imagePreviewUrl?: string
}

export interface HFTrendingModel {
  repo_id: string
  name: string
  pipeline_tag: string
  modality: string
  is_gguf: boolean
  is_gated: boolean
  suggested_pattern: string
  likes: number
  downloads: number
  param_count?: number
  param_label?: string
  est_vram_gb?: number
  deploy_status?: string
  deploy_label_zh?: string
  deploy_label_en?: string
}

export interface HFWeightFile {
  filename: string
  size_gb: number
  fit_status: string
  fit_zh: string
  fit_en: string
}

export interface HFModelDetail extends HFTrendingModel {
  ok: boolean
  error?: string
  author?: string
  license?: string
  base_model?: string
  architecture?: string
  context_length?: number
  last_modified?: string
  used_storage_gb?: number
  weight_files?: HFWeightFile[]
  readme_excerpt?: string
}

export interface PublicSettings {
  language: Language
  darkMode: boolean
  maskServerURL: boolean
  colabServerURL: string
  wakeGPUChoiceV2: GPUChoice
  totalBudgetCU: number
  idleTimeoutMinutes: number
  qwenContextLengthK: number
  reasoningEffort: ReasoningEffort
  apiAccessKey: string
  mediaElapsedSecondsMap: Record<string, number>
  hasSeenOnboardingGuide_v1: boolean
  combinedTelemetryChartMode: boolean
  hfToken: string
  customModels: Record<string, unknown>[]
  autoDownloadBrowser: boolean
  hasAdminPassword: boolean
  adminPasswordLength: number
  mediaDir: string
  version: string
  unprotectedPublicBind: boolean
}

export interface BridgeAccountStatus {
  ok?: boolean
  logged_in: boolean
  email: string
  paid_balance?: number | null
  burn_rate_hourly?: number | null
  active_assignments?: number
  sessions?: Array<{
    name: string
    endpoint: string
    accelerator: string
    variant: string
    shape: string
  }>
  ws_connected?: boolean
  warning?: string
  error?: string
}

export interface WebAuthStatus {
  auth_required: boolean
  authenticated: boolean
  unprotected_public_bind: boolean
}
