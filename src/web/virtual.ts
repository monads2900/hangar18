import { type RefObject, useLayoutEffect, useState } from 'react';

/** Rows drawn above and below the screen, so fast scrolling doesn't show gaps. */
const OVERSCAN = 2;

type Rows = { first: number; last: number };

/** The rows, `first` up to but not including `last`, of a list that starts `top` px below the top of the screen. */
const visibleRows = (top: number, screen: number, rowHeight: number, rows: number): Rows => ({
  first: Math.max(0, Math.floor(-top / rowHeight) - OVERSCAN),
  last: Math.min(rows, Math.ceil((screen - top) / rowHeight) + OVERSCAN),
});

/** The width of an element, kept up to date. */
const useWidth = (box: RefObject<HTMLElement | null>) => {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
    observer.observe(box.current as HTMLElement);
    return () => observer.disconnect();
  }, [box]);
  return width;
};

/** The rows of a long list in the page's scroll that are on screen or near it; only those are drawn. */
const useVisibleRows = (box: RefObject<HTMLElement | null>, rowHeight: number, rows: number) => {
  const [range, setRange] = useState<Rows>({ first: 0, last: 0 });
  useLayoutEffect(() => {
    const update = () => {
      const next = visibleRows((box.current as HTMLElement).getBoundingClientRect().top, innerHeight, rowHeight, rows);
      setRange((now) => (now.first === next.first && now.last === next.last ? now : next));
    };
    update();
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    return () => {
      removeEventListener('scroll', update);
      removeEventListener('resize', update);
    };
  }, [box, rowHeight, rows]);
  return range;
};

export { useVisibleRows, useWidth, visibleRows };
