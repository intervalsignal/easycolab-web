import { FormEvent, useState } from 'react'
import { Loader2, Lock, Zap } from 'lucide-react'
import { useStudioStore } from '../../store/useStudioStore'
import { tr } from '../../utils/i18n'

export function WebLoginScreen() {
  const { language, loginWeb } = useStudioStore()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!password.trim() || submitting) return
    setSubmitting(true)
    setError(null)
    const err = await loginWeb(password)
    setSubmitting(false)
    if (err) setError(err)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950 p-4">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-5"
      >
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md">
            <Zap className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">EasyColab Web Studio</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tr(language, '请输入服务器配置的访问密码（EASYCOLAB_WEB_PASSWORD）', 'Enter your configured server access password (EASYCOLAB_WEB_PASSWORD)')}
          </p>
        </div>

        <div className="space-y-2">
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={tr(language, '访问密码', 'Access Password')}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
          {error && <div className="text-xs text-rose-500 font-medium">{error}</div>}
        </div>

        <button
          type="submit"
          disabled={submitting || !password.trim()}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-95 disabled:opacity-50 py-2.5 text-sm font-semibold text-white shadow-sm"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{tr(language, '解锁工作台', 'Unlock Studio')}</span>
        </button>
      </form>
    </div>
  )
}
