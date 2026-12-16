// The flame of the training buff, for use inside another drawing.

/** 9.2 wide and 12.4 high, centred on 0,0. */
const FLAME = 'M0,-6 C1.2,-3 4.6,-1.6 4.6,2 C4.6,4.8 2.6,6.4 0,6.4 C-2.6,6.4 -4.6,4.8 -4.6,2 C-4.6,0.2 -3.4,-0.8 -2.8,-2 C-2.2,-0.8 -1.6,-0.4 -1,-0.4 C-1.4,-2.6 -0.8,-4.6 0,-6 Z';

export function Flame(props: { x: number; y: number; scale: number; lit: boolean }) {
  return <path d={FLAME} transform={`translate(${props.x},${props.y}) scale(${props.scale})`} fill={props.lit ? 'var(--accent)' : 'var(--faint)'} />;
}
