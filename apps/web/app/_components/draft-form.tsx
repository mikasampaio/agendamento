'use client';

import { type ComponentProps, useState } from 'react';

export function DraftForm({ onChange, onReset, ...props }: ComponentProps<'form'>) {
  const [dirty, setDirty] = useState(false);

  return (
    <form
      {...props}
      data-dirty={dirty}
      onChange={(event) => {
        setDirty(true);
        onChange?.(event);
      }}
      onReset={(event) => {
        setDirty(false);
        onReset?.(event);
      }}
    />
  );
}
