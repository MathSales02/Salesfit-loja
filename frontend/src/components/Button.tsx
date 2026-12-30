import type { ButtonHTMLAttributes } from 'react';

const base =
  'inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3 text-center font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60';

export const buttonStyles = {
  primary: `${base} bg-brand text-on-brand hover:bg-brand-hover`,
  secondary: `${base} border border-line bg-surface text-ink hover:bg-raised`,
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof buttonStyles;
}

export function Button({ variant = 'primary', className = '', type = 'button', ...props }: Props) {
  return <button type={type} className={`${buttonStyles[variant]} ${className}`} {...props} />;
}
