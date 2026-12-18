import type { ComponentPropsWithRef } from 'react';

type GameButtonProps = ComponentPropsWithRef<'button'> & {
  size?: 'small' | 'regular' | 'large' | 'icon';
  fullWidth?: boolean;
};

// Keep native children and form semantics for scene listeners and dialog forms.
export default function GameButton({ size = 'regular', fullWidth, ...props }: GameButtonProps) {
  return <button data-game-button={size} data-full-width={fullWidth || undefined} {...props} />;
}
