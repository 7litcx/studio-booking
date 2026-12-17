import React from 'react'

interface SarSymbolProps {
  className?: string
  size?: number | string
}

export const SarSymbol: React.FC<SarSymbolProps> = ({
  className = '',
  size,
}) => {
  const cleanClassName = className.replace(/\bdark:invert\b/g, '').trim()
  const sizeClass = cleanClassName ? '' : 'h-[0.9em] w-auto'
  const style = size ? { width: size, height: size } : undefined

  return (
    <svg
      viewBox="0 0 100 112"
      fill="currentColor"
      aria-label="ر.س"
      role="img"
      className={`inline-block shrink-0 align-middle transition-colors ${sizeClass} ${cleanClassName}`.trim()}
      style={style}
    >
      {/* Left vertical stem with lower-left diagonal hook */}
      <path d="M35 8.5L47 0v85.5c0 4.5-2.6 8.2-7.5 9.6L0 106.5l4.2-13.2 30.8-8.7V8.5z" />
      {/* Right vertical stem with middle-right horizontal wing */}
      <path d="M59 14L71 5.5v65l29-8-4.2 13.8L59 86.8V14z" />
      {/* Main diagonal crossbar spanning both stems */}
      <path d="M9 57.5L100 35l-4.2 13.8L4.5 71.2 9 57.5z" />
      {/* Bottom-right short accent stroke */}
      <path d="M62.5 98.5L99 88.5l-4.2 13.8L58.5 112l4-13.5z" />
    </svg>
  )
}

export default SarSymbol
