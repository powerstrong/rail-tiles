import type { ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon';

type NativeButton = ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({ variant = 'primary', className, type = 'button', ...props }: NativeButton & {
  variant?: 'primary' | 'secondary' | 'quiet';
}) {
  return <button type={type} className={className ? `${variant} ${className}` : variant} {...props} />;
}

export function IconButton({ icon, label, className, ...props }: Omit<NativeButton, 'children'> & {
  icon: IconName;
  label: string;
}) {
  return <button type="button" className={className ? `icon-btn ${className}` : 'icon-btn'} aria-label={label} {...props}>
    <Icon name={icon} />
  </button>;
}
