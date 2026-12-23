import { useLayoutEffect, useState } from "preact/hooks";

export function useColumns(): [number, (grid: HTMLElement | null) => void] {
  const [grid, setGrid] = useState<HTMLElement | null>(null);
  const [columns, setColumns] = useState(1);
  useLayoutEffect(() => {
    if (!grid) return;
    const count = () => setColumns(getComputedStyle(grid).gridTemplateColumns.split(" ").length);
    const resized = new ResizeObserver(count);
    resized.observe(grid);
    count();
    return () => resized.disconnect();
  }, [grid]);
  return [columns, setGrid];
}
