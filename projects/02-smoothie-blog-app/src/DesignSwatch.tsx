import { useEffect, useRef } from 'react';
import { paintPattern, paletteByName, patternById } from './studio/patterns';

// Stands in for a product photo that doesn't exist yet: a sample of an SJT pattern.
export function DesignSwatch({ pattern = 'ankara-diamond' }: { pattern?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) paintPattern(ctx, 560, 500, pattern, paletteByName(patternById(pattern).palette), 1.6);
  }, [pattern]);
  return <canvas ref={ref} width={560} height={500} className="design-swatch" role="img" aria-label={`No photo yet: a sample of the ${patternById(pattern).name} pattern`} />;
}
