import React from 'react';

interface BrandLogoProps {
  variant?: 'horizontal' | 'stacked' | 'mark-only';
  theme?: 'dark' | 'light' | 'gold';
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export function BrandLogo({
  variant = 'horizontal',
  theme = 'dark',
  className = '',
  size = 'md',
}: BrandLogoProps) {
  // Color tokens
  const goldColor = '#B99A63';
  const navyColor = '#17263D';
  const ivoryColor = '#F8F5EF';

  const markColor = theme === 'light' ? goldColor : theme === 'gold' ? goldColor : navyColor;
  const textColor = theme === 'light' ? ivoryColor : navyColor;
  const subtextColor = theme === 'light' ? '#C8BCA8' : '#736B5E';

  // Sizing
  const markDimensions = {
    sm: { w: 32, h: 32 },
    md: { w: 42, h: 42 },
    lg: { w: 54, h: 54 },
    xl: { w: 72, h: 72 },
  }[size];

  const textSizeClasses = {
    sm: 'text-sm tracking-[0.22em]',
    md: 'text-base sm:text-lg tracking-[0.24em]',
    lg: 'text-xl sm:text-2xl tracking-[0.26em]',
    xl: 'text-2xl sm:text-3xl tracking-[0.28em]',
  }[size];

  const subtextSizeClasses = {
    sm: 'text-[9px] tracking-[0.28em]',
    md: 'text-[10px] tracking-[0.3em]',
    lg: 'text-xs tracking-[0.32em]',
    xl: 'text-sm tracking-[0.34em]',
  }[size];

  // JB Monogram mark matching the reference Didone/Playfair ligature
  const MonogramMark = (
    <div
      style={{ width: markDimensions.w, height: markDimensions.h }}
      className="shrink-0 flex items-center justify-center transition-transform duration-300 group-hover:scale-105"
    >
      <span
        className="font-serif font-bold tracking-tighter leading-none select-none text-left"
        style={{
          fontSize: size === 'sm' ? 24 : size === 'md' ? 32 : size === 'lg' ? 42 : 54,
          color: markColor,
          letterSpacing: '-0.07em',
        }}
      >
        JB
      </span>
    </div>
  );

  if (variant === 'mark-only') {
    return <div className={`inline-flex items-center justify-center ${className}`}>{MonogramMark}</div>;
  }

  if (variant === 'stacked') {
    return (
      <div className={`flex flex-col items-center text-center group ${className}`}>
        {MonogramMark}
        <div className="mt-2 flex flex-col items-center">
          <span
            className={`font-serif font-bold tracking-[0.18em] uppercase transition-colors ${textSizeClasses}`}
            style={{ color: textColor }}
          >
            JUTT BROTHERS
          </span>
          <div className="flex items-center gap-2 mt-1">
            <span className="w-4 h-[1px] bg-[#B99A63]/50" />
            <span
              className={`font-sans uppercase font-medium ${subtextSizeClasses}`}
              style={{ color: subtextColor }}
            >
              LUXURY TEXTILES • EST. 1994
            </span>
            <span className="w-4 h-[1px] bg-[#B99A63]/50" />
          </div>
        </div>
      </div>
    );
  }

  // Default: Horizontal layout matching the reference header
  return (
    <div className={`inline-flex items-center gap-2 sm:gap-2.5 group select-none ${className}`}>
      {MonogramMark}
      <span
        className={`font-serif font-bold uppercase transition-colors tracking-[0.16em] ${textSizeClasses}`}
        style={{ color: textColor }}
      >
        JUTT BROTHERS
      </span>
    </div>
  );
}
