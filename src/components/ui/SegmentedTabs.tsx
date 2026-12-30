import React from 'react';

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
}

/**
 * Controlo segmentado (pill) — padrão "Week / Month / Year" da referência Finora
 * e dos tabs de período do Ship X. Substitui os dropdowns em ecrã pequeno.
 */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
  fill = false,
}: {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  className?: string;
  /** Em ecrã estreito os itens repartem a largura disponível. */
  fill?: boolean;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 rounded-full border border-[#E8EBEF] bg-[#F7F8FA] p-1 ${className}`}
    >
      {options.map((option) => {
        const isActive = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(option.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              fill ? 'flex-1' : ''
            } whitespace-nowrap ${
              isActive
                ? 'bg-[#172B4D] text-white shadow-sm'
                : 'text-[#5E6C84] hover:text-[#172B4D]'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
