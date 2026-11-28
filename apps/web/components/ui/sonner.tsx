// Adapted from shadcn/ui (MIT); see LICENSE.md in this directory.
'use client';

import { CircleCheck, CircleX, Info, LoaderCircle, TriangleAlert } from 'lucide-react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

/** Toasts do painel (shadcn/sonner) com a paleta e a fonte do projeto; tema claro fixo. */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      closeButton
      icons={{
        success: <CircleCheck className="size-5 text-[#146c43]" />,
        error: <CircleX className="size-5 text-destructive" />,
        info: <Info className="size-5 text-primary" />,
        warning: <TriangleAlert className="size-5 text-[#b54708]" />,
        loading: <LoaderCircle className="size-5 animate-spin text-muted-foreground" />,
      }}
      toastOptions={{
        classNames: {
          toast:
            'font-[Manrope,sans-serif]! rounded-xl! border! border-border! bg-white! text-foreground! shadow-lg! gap-3!',
          title: 'text-sm! font-semibold!',
          description: 'text-sm! text-muted-foreground!',
        },
      }}
      {...props}
    />
  );
}

export { Toaster };
