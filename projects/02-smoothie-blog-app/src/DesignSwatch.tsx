import { useEffect, useRef } from 'react';
import { drawDesign } from './designWraps';

// Stands in for a product photo that doesn't exist yet: a sample of an SJT design.
export function DesignSwatch({ design = 'Ankara pattern' }: { design?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (ref.current) drawDesign(ref.current, design); }, [design]);
  return <canvas ref={ref} width={560} height={500} className="design-swatch" role="img" aria-label={`No photo yet: a sample of the ${design} design`} />;
}
