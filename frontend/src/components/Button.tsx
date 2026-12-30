import type { ButtonHTMLAttributes } from 'react';

const base =
  'inline-flex min-h-12 items-center justify-center rounded-md px-5 py-3 text-center font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60';

export const buttonStyles = {
  primary: `${base} bg-ember text-white hover:bg-ember-dark`,
  secondary: `${base} border border-ink/40 bg-white text-ink hover:bg-mist`,
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof buttonStyles;
}

export function Button({ variant = 'primary', className = '', type = 'button', ...props }: Props) {
  return <button type={type} className={`${buttonStyles[variant]} ${className}`} {...props} />;
}
