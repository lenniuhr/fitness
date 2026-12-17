// The picture of a stretch, rendered from the posed figure in tools/stretches.
// The files show the right side; the left one is the mirror image.

const files = import.meta.glob<string>('../../assets/stretches/*.webp', { eager: true, query: '?url', import: 'default' });

export function StretchPicture(props: { id: string; mirrored?: boolean; class?: string }) {
  return <img class={`stretch-picture ${props.class ?? ''}`} src={files[`../../assets/stretches/${props.id}.webp`]} alt="" style={props.mirrored ? { transform: 'scaleX(-1)' } : undefined} />;
}
