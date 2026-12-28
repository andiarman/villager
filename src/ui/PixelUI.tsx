import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { PixelIcon } from './PixelIcons';

export function PixelPanel({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={`pixel-panel ${className}`}>{children}</div>;
}

interface PixelButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

export function PixelButton({
  active = false,
  className = '',
  children,
  ...rest
}: PixelButtonProps) {
  return (
    <button
      type="button"
      className={`pixel-btn ${active ? 'active' : ''} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function PixelCheckbox({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      className={`pixel-checkbox ${checked ? 'checked' : ''}`}
      onClick={() => onChange(!checked)}
    >
      {checked && <PixelIcon name="check" size={12} />}
    </button>
  );
}

export function PixelProgressBar({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="happiness-bar">
      <div className="happiness-fill" style={{ width: `${clamped}%` }} />
    </div>
  );
}
