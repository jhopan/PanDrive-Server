import { useCallback, useEffect, useState } from 'react'
import { ExternalLink, Image as ImageIcon, Images, RefreshCw, Video } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/drive/PageHeader'
import { useI18n } from '@/lib/i18n'
import { apiFetch, formatBytes, formatDate } from '@/lib/api'

type GalleryItem = {
  id: string
  name: string
  mimeType: string
  sizeBytes: string
  thumbnailUrl: string
  updatedAt: string
  connectedAccount: { id: string; email: string }
  folder?: { id: string; name: string }
}

// Thumbnails come from Google's CDN (thumbnailLink), so the browser talks to Google directly:
// PanDrive's bandwidth stays near zero. onError falls back to an icon tile.
export function GalleryPage() {
  const { t } = useI18n()
  const [items, setItems] = useState<GalleryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState<Record<string, boolean>>({})
  const [filter, setFilter] = useState<'all' | 'video' | 'image'>('all')
  const [total, setTotal] = useState(0)
  const [counts, setCounts] = useState({ all: 0, images: 0, videos: 0 })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const type = filter === 'all' ? '' : `?type=${filter}`
      const data = await apiFetch<{ items: GalleryItem[]; total: number; counts: { all: number; images: number; videos: number } }>(`/gallery${type}`)
      setItems(data.items)
      setTotal(data.total)
      setCounts(data.counts)
      setMessage('')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to load gallery')
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    load().catch(() => undefined)
  }, [load])

  const isVideo = (mime: string) => mime.startsWith('video/')
  const visibleItems = items


  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <PageHeader
        title="Gallery"
        description="Image dan video dari semua akun Drive. Thumbnail dimuat langsung dari Google (hemat bandwidth)."
        actions={
          <Button variant="outline" size="sm" onClick={() => load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t('Filter gallery by media type')}>
        {([
          { id: 'all', label: t('All media'), count: counts.all, icon: Images },
          { id: 'image', label: t('Images'), count: counts.images, icon: ImageIcon },
          { id: 'video', label: t('Videos'), count: counts.videos, icon: Video },
        ] as const).map(({ id, label, count, icon: Icon }) => (
          <Button
            key={id}
            type="button"
            variant={filter === id ? 'soft' : 'outline'}
            size="sm"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            <Icon className="h-4 w-4" />
            {label} <span className="text-slate-500">{count}</span>
          </Button>
        ))}
      </div>

      {message ? (
        <Card className="mb-4 border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">{message}</Card>
      ) : null}

      {!loading && total === 0 ? (
        <Card className="grid place-items-center gap-2 p-12 text-center">
          <ImageIcon className="h-10 w-10 text-slate-300" />
          <p className="text-sm font-semibold text-slate-500">{t(filter === 'all' ? 'No media yet.' : filter === 'video' ? 'No videos found.' : 'No images found.')}</p>
          <p className="text-xs text-slate-400">{t('Sync a Drive account first, or upload media.')}</p>
        </Card>
      ) : null}
      {total > visibleItems.length ? <p className="mb-3 text-xs text-slate-500">{t('Showing')} {visibleItems.length} {t('of')} {total} {t('media items.')}</p> : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {visibleItems.map((item) => (
          <Card key={item.id} className="group overflow-hidden p-0">
            <div className="relative aspect-square bg-slate-100 dark:bg-slate-800">
              {failed[item.id] || !item.thumbnailUrl ? (
                <div className="grid h-full place-items-center text-slate-300">
                  {isVideo(item.mimeType) ? <span className="text-3xl">🎬</span> : <ImageIcon className="h-10 w-10" />}
                </div>
              ) : (
                <img
                  src={item.thumbnailUrl}
                  alt={item.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setFailed((prev) => ({ ...prev, [item.id]: true }))}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              )}
              <div className="absolute left-2 top-2 flex gap-1">
                {isVideo(item.mimeType) ? (
                  <span className="rounded-md bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-bold text-white">VIDEO</span>
                ) : null}
                {(() => {
                  const bytes = Number(item.sizeBytes)
                  const mb = bytes / (1024 * 1024)
                  const heavy = mb >= 200
                  const medium = mb >= 5 && mb < 200
                  return (
                    <span
                      title={heavy ? 'File besar — nonton/unduh lewat Wi-Fi' : medium ? 'Sedang — hati-hati pakai kuota' : 'Kecil — aman dibuka kapan pun'}
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white ${heavy ? 'bg-red-600/90' : medium ? 'bg-amber-500/90' : 'bg-emerald-600/90'}`}
                    >
                      {formatBytes(bytes)}
                    </span>
                  )
                })()}
              </div>
            </div>
            <div className="space-y-0.5 p-3">
              <p className="truncate text-[13px] font-bold" title={item.name}>{item.name}</p>
              <p className="text-[11px] text-slate-500">{formatBytes(Number(item.sizeBytes))} · {formatDate(item.updatedAt)}</p>
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[11px] text-slate-400" title={item.connectedAccount.email}>{item.connectedAccount.email}{item.folder ? ` · ${item.folder.name}` : ''}</p>
                <button
                  type="button"
                  title="Buka viewer Google (streaming, tidak lewat server ini)"
                  onClick={async () => {
                    try {
                      const res = await apiFetch<{ url: string }>(`/files/${item.id}/view-url`)
                      if (res.url) window.open(res.url, '_blank', 'noopener')
                    } catch { setMessage('Gagal membuka viewer') }
                  }}
                  className="shrink-0 rounded-lg border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
