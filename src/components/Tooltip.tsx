import type { ReactNode } from 'react';

interface TooltipProps {
  content: string;
  children: ReactNode;
  position?: 'top' | 'bottom';
  align?: 'center' | 'start' | 'end';
  className?: string;
}

/**
 * Accessible Liquid Glass tooltip that reveals smoothly on pointer hover and
 * keyboard focus-within without shifting layout geometry.
 */
export function Tooltip({
  content,
  children,
  position = 'top',
  align = 'center',
  className = '',
}: TooltipProps) {
  const positionClasses =
    position === 'bottom'
      ? 'top-full mt-2'
      : 'bottom-full mb-2';

  const alignClasses =
    align === 'start'
      ? 'left-0'
      : align === 'end'
      ? 'right-0'
      : 'left-1/2 -translate-x-1/2';

  return (
    <span className={`group/tooltip relative inline-flex ${className}`}>
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute z-50 w-max max-w-[230px] rounded-xl px-2.5 py-1.5 text-[11px] font-medium leading-snug text-slate-50 opacity-0 shadow-lg backdrop-blur-md transition-[opacity,transform] duration-150 ease-out group-hover/tooltip:translate-y-0 group-hover/tooltip:opacity-100 group-has-[:focus-visible]/tooltip:translate-y-0 group-has-[:focus-visible]/tooltip:opacity-100 bg-slate-900/92 ring-1 ring-white/15 dark:bg-slate-800/95 dark:text-slate-100 ${positionClasses} ${alignClasses} ${
          position === 'bottom' ? '-translate-y-1' : 'translate-y-1'
        }`}
      >
        {content}
      </span>
    </span>
  );
}
