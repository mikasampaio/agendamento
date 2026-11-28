'use client';

import { ChevronDown } from 'lucide-react';
import type * as React from 'react';
import { cn } from '../../lib/utils';

/**
 * `<select>` nativo (acessível, funciona com teclado e leitores de tela) com a seta do
 * lucide-react no lugar da seta do navegador. `className` vai no contêiner (largura, margens).
 */
export function NativeSelect({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <div className={cn('relative', className)}>
      <select
        data-slot="native-select"
        {...props}
        // `!` vence o estilo global de `.panel-main select` (panel.css, fora de camadas).
        className="min-h-11! w-full cursor-pointer appearance-none truncate rounded-full! border! border-input! bg-white! py-2.5! pr-10! pl-4! text-base! leading-6! text-foreground transition-[border-color,box-shadow] outline-none focus-visible:border-ring! focus-visible:ring-3 focus-visible:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
    </div>
  );
}
