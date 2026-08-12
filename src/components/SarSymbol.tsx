import React from 'react'

interface SarSymbolProps {
  className?: string
  size?: number | string
}

export const SarSymbol: React.FC<SarSymbolProps> = ({ 
  className = "", 
  size 
}) => {
  const style = size ? { width: size, height: size } : undefined

  return (
    <img 
      src="/assets/sar-symbol.png" 
      alt="ر.س" 
      className={`h-4 w-auto inline-block shrink-0 align-middle dark:invert transition-all ${className}`}
      style={style}
    />
  )
}

export default SarSymbol
