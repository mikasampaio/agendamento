// Adapted from shadcn/ui (MIT); see LICENSE.md in this directory.
'use client';

import * as SwitchPrimitive from '@radix-ui/react-switch';
import type * as React from 'react';
import { cn } from '../../lib/utils';

function Switch({
  className,
  size = 'default',
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & {
  size?: 'sm' | 'default';
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        "peer inline-flex h-6 w-10 shrink-0 items-center rounded-full border-0 bg-[url('/figma/switch-off.svg')] p-0 outline-none focus-visible:outline-3 focus-visible:outline-ring focus-visible:outline-offset-3 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-[url('/figma/switch-on.svg')]",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb data-slot="switch-thumb" className="sr-only" />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
