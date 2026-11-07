'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

/** Associates a portal with its private area, even when that area is hidden for session checks. */
export function usePanelSurface() {
  const anchor = useRef<HTMLSpanElement>(null);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = anchor.current;
    if (!element) return;

    setContainer(element.closest<HTMLElement>('.manager-page'));

    const sync = () => setVisible(!element.parentElement?.closest('[hidden]'));
    sync();

    const observer = new MutationObserver(() => flushSync(sync));
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden'],
    });

    return () => observer.disconnect();
  }, []);

  return { anchor, container, visible };
}
