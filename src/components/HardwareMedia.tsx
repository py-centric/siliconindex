import { useState } from 'react';
import type { DiagramKind } from '../types/hardware';

interface HardwareMediaProps {
  imageUrl?: string;
  diagramKind: DiagramKind;
  alt: string;
  label: string;
  className?: string;
}

function TechnicalSchematic({ kind, label }: { kind: DiagramKind; label: string }) {
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-slate-100 p-6 text-slate-600 dark:bg-slate-900 dark:text-slate-300">
      <svg
        aria-hidden="true"
        viewBox="0 0 240 150"
        className="h-32 w-48 stroke-current"
        fill="none"
        strokeWidth="1.5"
      >
        {/* Subtle technical blueprint grid */}
        <path
          d="M20 25 H220 M20 75 H220 M20 125 H220 M60 15 V135 M120 15 V135 M180 15 V135"
          className="stroke-slate-300/60 dark:stroke-slate-700/60"
          strokeWidth="0.75"
        />
        {kind === 'cpu' && (
          <g>
            <rect x="70" y="25" width="100" height="100" rx="6" className="fill-slate-200/70 dark:fill-slate-800/80" />
            <rect x="86" y="41" width="68" height="68" rx="4" className="fill-slate-300/60 dark:fill-slate-700/80" />
            <rect x="104" y="59" width="32" height="32" rx="2" className="stroke-blue-600 dark:stroke-blue-400" strokeWidth="1.8" />
            <path d="M84 18 V25 M102 18 V25 M120 18 V25 M138 18 V25 M156 18 V25" />
            <path d="M84 125 V132 M102 125 V132 M120 125 V132 M138 125 V132 M156 125 V132" />
            <path d="M63 45 H70 M63 65 H70 M63 85 H70 M63 105 H70" />
            <path d="M170 45 H177 M170 65 H177 M170 85 H177 M170 105 H177" />
          </g>
        )}
        {kind === 'gpu' && (
          <g>
            <rect x="30" y="42" width="180" height="66" rx="5" className="fill-slate-200/70 dark:fill-slate-800/80" />
            <circle cx="72" cy="75" r="20" />
            <circle cx="120" cy="75" r="20" className="stroke-blue-600 dark:stroke-blue-400" />
            <circle cx="168" cy="75" r="20" />
            <circle cx="72" cy="75" r="5" />
            <circle cx="120" cy="75" r="5" />
            <circle cx="168" cy="75" r="5" />
            <path d="M52 108 V116 H148 V108" />
          </g>
        )}
        {kind === 'motherboard' && (
          <g>
            <rect x="48" y="18" width="144" height="114" rx="4" className="fill-slate-200/70 dark:fill-slate-800/80" />
            <rect x="86" y="34" width="38" height="38" rx="3" className="stroke-blue-600 dark:stroke-blue-400" />
            <path d="M140 30 V74 M150 30 V74 M160 30 V74 M170 30 V74" strokeWidth="2.5" />
            <rect x="64" y="88" width="112" height="8" rx="1" />
            <rect x="64" y="104" width="90" height="8" rx="1" />
            <rect x="56" y="30" width="20" height="44" rx="2" />
          </g>
        )}
        {kind === 'ram' && (
          <g>
            <rect x="34" y="46" width="172" height="24" rx="3" className="fill-slate-200/70 dark:fill-slate-800/80" />
            <rect x="34" y="82" width="172" height="24" rx="3" className="fill-slate-200/70 dark:fill-slate-800/80" />
            <path d="M48 70 V74 M66 70 V74 M84 70 V74 M102 70 V74 M138 70 V74 M156 70 V74 M174 70 V74 M192 70 V74" />
            <path d="M48 106 V110 M66 106 V110 M84 106 V110 M102 106 V110 M138 106 V110 M156 106 V110 M174 106 V110 M192 106 V110" />
            <path d="M44 58 H196" className="stroke-blue-600 dark:stroke-blue-400" />
            <path d="M44 94 H196" className="stroke-blue-600 dark:stroke-blue-400" />
          </g>
        )}
        {kind === 'psu' && (
          <g>
            <rect x="46" y="32" width="148" height="86" rx="5" className="fill-slate-200/70 dark:fill-slate-800/80" />
            <circle cx="96" cy="75" r="28" />
            <circle cx="96" cy="75" r="18" strokeDasharray="4 3" />
            <circle cx="96" cy="75" r="6" className="stroke-blue-600 dark:stroke-blue-400" />
            <rect x="142" y="46" width="38" height="16" rx="2" />
            <rect x="142" y="70" width="38" height="16" rx="2" />
            <rect x="142" y="94" width="24" height="12" rx="2" className="stroke-blue-600 dark:stroke-blue-400" />
          </g>
        )}
        {(kind === 'case' || kind === 'storage' || kind === 'laptop' || kind === 'phone' || kind === 'console') && (
          <g>
            <rect x="64" y="22" width="112" height="106" rx="5" className="fill-slate-200/70 dark:fill-slate-800/80" />
            <rect x="76" y="34" width="88" height="58" rx="2" className="stroke-blue-600 dark:stroke-blue-400" />
            <path d="M76 108 H164" />
          </g>
        )}
      </svg>
      <span className="mt-2 max-w-[90%] text-center font-mono text-[11px] leading-snug text-slate-500 dark:text-slate-400">
        {label}
      </span>
    </div>
  );
}

export function HardwareMedia({
  imageUrl,
  diagramKind,
  alt,
  label,
  className = '',
}: HardwareMediaProps) {
  const [failed, setFailed] = useState(false);

  if (!imageUrl || failed) {
    return (
      <div className={`aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-900 ${className}`}>
        <TechnicalSchematic kind={diagramKind} label={label} />
      </div>
    );
  }

  return (
    <div className={`aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-900 ${className}`}>
      <img
        src={imageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
      />
    </div>
  );
}
