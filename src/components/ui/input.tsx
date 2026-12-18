import * as React from 'react'
import { cn } from '@/lib/utils'

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={cn(
        'flex h-10 w-full rounded-lg border border-white/10 bg-[#080D18] px-3 py-2 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFC] disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  ),
)
Input.displayName = 'Input'
