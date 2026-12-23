import type { ReactNode } from 'react'

const HEART = 'M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3.3 4.5 7 4.5c2.1 0 3.9 1.2 5 3 1.1-1.8 2.9-3 5-3 3.7 0 6.1 3.7 4.6 7.2C19.5 16.4 12 21 12 21z'

const I = ({ size = 24, sw = 2, fill = 'none', children }: { size?: number; sw?: number; fill?: string; children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={fill === 'none' ? 'currentColor' : 'none'} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

export const Icon = {
  heart: (p: { size?: number; filled?: boolean }) => (
    <svg width={p.size ?? 24} height={p.size ?? 24} viewBox="0 0 24 24" fill={p.filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={p.filled ? 0 : 2} aria-hidden="true">
      <path d={HEART} />
    </svg>
  ),
  search: () => <I size={20} sw={2.2}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></I>,
  book: () => <I><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5z" /><path d="M4 19a2 2 0 012-2h13" /></I>,
  plus: (p: { size?: number }) => <I size={p.size ?? 26} sw={2.6}><path d="M12 5v14M5 12h14" /></I>,
  timer: (p: { size?: number }) => <I size={p.size}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></I>,
  gear: () => <I><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></I>,
  back: () => <I size={22} sw={2.4}><path d="M15 5l-7 7 7 7" /></I>,
  grip: () => <I size={22} fill="currentColor">{[6, 12, 18].flatMap((y) => [8.5, 15.5].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.9" />))}</I>,
  next: () => <I size={20} sw={2.4}><path d="M9 5l7 7-7 7" /></I>,
  close: (p: { size?: number }) => <I size={p.size ?? 20} sw={2.4}><path d="M6 6l12 12M18 6L6 18" /></I>,
  toque: () => <I size={22} sw={2.2}><path d="M6 13.9A4 4 0 018 6.1a5 5 0 018 0 4 4 0 012 7.8V20H6v-6.1z" /><path d="M6 17h12" /></I>,
  pen: () => <I size={22}><path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></I>,
  jar: () => <I size={26}><path d="M7 3h10v3H7z" /><path d="M6 6h12v13a2 2 0 01-2 2H8a2 2 0 01-2-2V6z" /><path d="M9 12h6" /></I>,
  sun: () => <I size={14} sw={2.4}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2" /></I>,
  camera: () => <I size={22}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></I>,
  whisk: (p: { size?: number }) => <I size={p.size ?? 40} sw={1.6}><path d="M12 14v8" /><path d="M12 14c-4 0-5-5-5-8a5 5 0 0110 0c0 3-1 8-5 8z" /><path d="M12 14c-1.5 0-2-5-2-8s.9-5 2-5 2 2 2 5-.5 8-2 8z" /></I>,
  flame: (p: { size?: number }) => <I size={p.size ?? 26}><path d="M12 3c.5 3.5 6 6 6 11a6 6 0 01-12 0c0-2.2 1-3.8 2.5-5 .2 1.6.8 2.5 1.8 3C10 8.5 10.5 5.5 12 3z" /></I>,
  check: () => <I size={20} sw={2.6}><path d="M5 12l5 5L20 7" /></I>,
}

export function Hearts({ value, onChange, size = 16 }: { value: number; onChange?: (n: number) => void; size?: number }) {
  return (
    <span className="hearts" style={{ color: 'var(--rasp)' }} aria-label={onChange ? undefined : `Note : ${value} cœur${value > 1 ? 's' : ''} sur 3`} role={onChange ? 'group' : undefined}>
      {[1, 2, 3].map((n) =>
        onChange ? (
          <button key={n} type="button" aria-label={`${n} cœur${n > 1 ? 's' : ''}`} aria-pressed={value >= n} onClick={() => onChange(value === n ? 0 : n)} style={{ color: 'inherit' }}>
            <Icon.heart size={size} filled={value >= n} />
          </button>
        ) : (
          <Icon.heart key={n} size={size} filled={value >= n} />
        ),
      )}
    </span>
  )
}

export function Pic({ src, className, style, children }: { src?: string; className?: string; style?: React.CSSProperties; children?: ReactNode }) {
  return (
    <div className={`pic ${className ?? ''}`} style={{ ...style, backgroundImage: src ? `url(${src})` : undefined }}>
      {!src && (children ?? <Icon.whisk size={28} />)}
    </div>
  )
}
