import { Info } from 'lucide-react'
import { LEGAL_DISCLAIMER } from '@/lib/constants'

export function Disclaimer({ className = '' }: { className?: string }) {
  return (
    <p className={`flex items-start gap-2 text-xs text-muted leading-relaxed ${className}`}>
      <Info size={14} className="shrink-0 mt-0.5" />
      <span>{LEGAL_DISCLAIMER}</span>
    </p>
  )
}
