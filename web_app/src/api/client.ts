import type {
  BridgeAccountStatus,
  HFModelDetail,
  HFTrendingModel,
  LocalMediaItem,
  PublicSettings,
  WebAuthStatus,
} from '../types/studio'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, {
    credentials: 'same-origin',
    ...init,
    headers: {
      ...(init?.body && typeof init.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
  })
  if (!resp.ok) {
    let detail = `HTTP ${resp.status}`
    try {
      const data = await resp.json()
      if (data?.detail) detail = String(data.detail)
      else if (data?.error) detail = typeof data.error === 'string' ? data.error : JSON.stringify(data.error)
    } catch {
      const txt = await resp.text().catch(() => '')
      if (txt) detail = txt.slice(0, 220)
    }
    throw new ApiError(resp.status, detail)
  }
  return resp.json() as Promise<T>
}

export const api = {
  // Web Auth Gate
  getWebAuthStatus: () => requestJson<WebAuthStatus>('/api/web_auth/status'),
  webLogin: (password: string) =>
    requestJson<{ ok: boolean; authenticated: boolean }>('/api/web_auth/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  webLogout: () =>
    requestJson<{ ok: boolean; authenticated: boolean }>('/api/web_auth/logout', { method: 'POST' }),

  // Settings
  getSettings: () => requestJson<PublicSettings>('/api/settings'),
  updateSettings: (patch: Partial<PublicSettings>) =>
    requestJson<PublicSettings>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  regenerateApiKey: () => requestJson<PublicSettings>('/api/settings/regenerate-api-key', { method: 'POST' }),
  setAdminPassword: (url: string | undefined, password: string) =>
    requestJson<PublicSettings>('/api/settings/admin-password', {
      method: 'POST',
      body: JSON.stringify({ url, password }),
    }),
  revealAdminPassword: () =>
    requestJson<{ url: string; username: string; password: string; has_password: boolean }>(
      '/api/settings/admin-password/reveal',
      { method: 'POST' },
    ),

  // Colab Bridge Control Plane
  getBridgeAuthStatus: () => requestJson<BridgeAccountStatus>('/api/bridge/auth/status'),
  getBridgeAuthUrl: () => requestJson<{ ok: boolean; auth_url?: string; error?: string }>('/api/bridge/auth/url', { method: 'POST' }),
  submitBridgeAuthCode: (code: string) =>
    requestJson<BridgeAccountStatus>('/api/bridge/auth/code', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  bridgeLogout: () => requestJson<BridgeAccountStatus>('/api/bridge/auth/logout', { method: 'POST' }),
  startBridgeWake: (gpu: string) =>
    requestJson<{ ok: boolean; already_running?: boolean; gpu?: string; error?: string }>('/api/bridge/wake', {
      method: 'POST',
      body: JSON.stringify({ gpu }),
    }),
  getBridgeWakeState: () =>
    requestJson<{
      is_waking: boolean
      gpu: string
      url: string
      error: string
      logs: string[]
      keepalive_active: boolean
      account: BridgeAccountStatus
    }>('/api/bridge/wake/state'),
  bridgeKeepalive: () => requestJson<BridgeAccountStatus>('/api/bridge/keepalive', { method: 'POST' }),
  bridgeStopAll: () => requestJson<BridgeAccountStatus & { message?: string }>('/api/bridge/stop_all', { method: 'POST' }),

  // Cloud VM Proxied Endpoints (/api/vm/minimax_api/*)
  vmStatus: (modelId: string) =>
    requestJson<Record<string, unknown>>(`/api/vm/minimax_api/status?model_id=${encodeURIComponent(modelId)}`),
  vmSelectModel: (payload: Record<string, unknown>) =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/select_model', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  vmDownloadModel: (payload: Record<string, unknown>) =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/download_model', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  vmLoadModel: (payload: Record<string, unknown>) =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/load_model', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  vmUnloadModel: (modelId: string) =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/unload_model', {
      method: 'POST',
      body: JSON.stringify({ model_id: modelId }),
    }),
  vmConfigIdle: (minutes: number) =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/config_idle', {
      method: 'POST',
      body: JSON.stringify({ idle_timeout_minutes: minutes }),
    }),
  vmConfigContext: (contextLength: number) =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/config_context', {
      method: 'POST',
      body: JSON.stringify({ context_length: contextLength }),
    }),
  vmConfigApiKey: (apiKey: string, initializeOnly = false) =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/config_api_key', {
      method: 'POST',
      body: JSON.stringify({ api_key: apiKey, initialize_only: initializeOnly }),
    }),
  vmRegisterCustomModel: (payload: Record<string, unknown>) =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/custom_model/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  vmRemoveCustomModel: (modelId: string) =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/custom_model/remove', {
      method: 'POST',
      body: JSON.stringify({ model_id: modelId, delete_weights: false }),
    }),
  vmGenerate: (payload: Record<string, unknown>) =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  vmJobStatus: (jobId: string) =>
    requestJson<Record<string, unknown>>(`/api/vm/minimax_api/job/${encodeURIComponent(jobId)}`),
  vmCancel: () =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/cancel', {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  // ComfyUI Cloud Actions
  vmComfyStart: (unloadExisting: boolean, forceRestart = false) =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/comfyui/start', {
      method: 'POST',
      body: JSON.stringify({ unload_existing: unloadExisting, force_restart: forceRestart }),
    }),
  vmComfyStop: () =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/comfyui/stop', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  vmComfyFreeVram: () =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/comfyui/free_vram', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  vmComfySyncDrive: () =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/comfyui/sync_drive', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  vmComfyDownloadWeight: (payload: { url_or_repo: string; filename: string; subfolder: string; hf_token: string }) =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/comfyui/download_weight', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  vmComfyInstallPack: (payload: { pack_id: string; auto_start: boolean; hf_token: string }) =>
    requestJson<Record<string, unknown>>('/api/vm/minimax_api/comfyui/install_pack', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // HuggingFace Discovery (Works online & offline)
  hfTrending: (category: string, searchQuery: string, forceRefresh = false) =>
    requestJson<{ ok: boolean; models: HFTrendingModel[] }>(
      `/api/hf/trending?category=${encodeURIComponent(category)}&search_query=${encodeURIComponent(searchQuery)}&force_refresh=${forceRefresh ? 'true' : 'false'}`,
    ),
  hfDetail: (repoId: string) =>
    requestJson<HFModelDetail>(`/api/hf/detail?repo_id=${encodeURIComponent(repoId)}`),

  // Local Media & Notebook
  listLocalMedia: () => requestJson<{ media_dir: string; items: LocalMediaItem[] }>('/api/local/media'),
  deleteLocalMedia: (filename: string) =>
    requestJson<{ ok: boolean; deleted: string }>(`/api/local/media/${encodeURIComponent(filename)}`, {
      method: 'DELETE',
    }),
  saveVmMedia: (vmPath: string, filename: string, elapsedSeconds?: number | null) =>
    requestJson<{ ok: boolean; item: LocalMediaItem }>('/api/local/save_vm_media', {
      method: 'POST',
      body: JSON.stringify({ vm_path: vmPath, filename, elapsed_seconds: elapsedSeconds ?? null }),
    }),
  pullComfyMedia: (relPath: string, filename: string) =>
    requestJson<{ ok: boolean; item: LocalMediaItem }>('/api/local/pull_comfy_media', {
      method: 'POST',
      body: JSON.stringify({ rel_path: relPath, filename }),
    }),
}
