import { initials } from '../../lib/format';

const PALETTE = ['#FFD9C2', '#C8E9F7', '#D6F0D4', '#F5D3E6', '#FFF0B8', '#DCD6F7', '#CFEDEA'];

function colorFor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

type AvatarProps = {
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
};

export function Avatar({ name, size = 'md' }: AvatarProps) {
  return (
    <span className={`avatar avatar--${size}`} style={{ background: colorFor(name) }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
