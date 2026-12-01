import { useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import type { Language, TaskModeItem } from '../../types/studio'
import { fileToBase64, tr } from '../../utils/i18n'

interface ModeSwitcherProps {
  lang: Language
  modes: TaskModeItem[]
  activeModeId: string
  onSelect: (id: string) => void
}

export function ModeSwitcher({ lang, modes, activeModeId, onSelect }: ModeSwitcherProps) {
  return (
    <div className={`grid gap-2.5 ${modes.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'}`}>
      {modes.map((m) => {
        const active = m.id === activeModeId
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => onSelect(m.id)}
            className={`text-left rounded-xl border p-3 transition-all ${
              active
                ? 'border-blue-500 bg-blue-500/8 dark:bg-blue-500/12 shadow-xs'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`text-xs font-bold ${active ? 'text-blue-700 dark:text-blue-300' : 'text-slate-800 dark:text-slate-100'}`}>
                {lang === 'en' ? m.titleEn : m.titleZh}
              </span>
              <span
                className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                  active ? 'border-blue-600' : 'border-slate-300 dark:border-slate-600'
                }`}
              >
                {active && <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
              {lang === 'en' ? m.subtitleEn : m.subtitleZh}
            </p>
          </button>
        )
      })}
    </div>
  )
}

interface ImageDropWellProps {
  lang: Language
  label: string
  previewUrl: string | null
  onChange: (payload: { dataUrl: string; rawBase64: string } | null) => void
}

export function ImageDropWell({ lang, label, previewUrl, onChange }: ImageDropWellProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0]
    if (!file || !file.type.startsWith('image/')) return
    const res = await fileToBase64(file)
    onChange(res)
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        void handleFiles(e.dataTransfer.files)
      }}
      onClick={() => inputRef.current?.click()}
      className={`relative cursor-pointer rounded-xl border-2 border-dashed transition-all h-36 flex flex-col items-center justify-center overflow-hidden ${
        dragging
          ? 'border-blue-500 bg-blue-500/10'
          : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 hover:border-blue-400'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleFiles(e.target.files)
          e.target.value = ''
        }}
      />
      {previewUrl ? (
        <>
          <img src={previewUrl} alt={label} className="w-full h-full object-contain bg-black/5 dark:bg-black/30" />
          <div className="absolute bottom-1.5 left-2 px-2 py-0.5 rounded bg-black/60 text-white text-[10px] font-medium">
            {label}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onChange(null)
            }}
            className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/65 hover:bg-rose-600 text-white"
            title={tr(lang, '清除图片', 'Remove image')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </>
      ) : (
        <div className="text-center px-3 space-y-1">
          <ImagePlus className="w-6 h-6 mx-auto text-slate-400" />
          <div className="text-xs font-medium text-slate-700 dark:text-slate-200">{label}</div>
          <div className="text-[11px] text-slate-400">{tr(lang, '点击或拖拽图片上传', 'Click or drag image here')}</div>
        </div>
      )}
    </div>
  )
}
