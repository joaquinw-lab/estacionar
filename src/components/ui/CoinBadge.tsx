import { formatCoins } from '@/lib/format'

export function CoinBadge({ amount, size = 'md' }: { amount: number; size?: 'sm' | 'md' | 'lg' }) {
  const cls = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-xs' : 'text-sm'
  const dot = size === 'lg' ? 'h-6 w-6' : size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'
  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold text-ink ${cls}`}>
      <span className={`${dot} rounded-full bg-coin grid place-items-center shrink-0`}>
        <span className="text-[0.6em] font-bold text-ink leading-none">P</span>
      </span>
      {formatCoins(amount)}
    </span>
  )
}
