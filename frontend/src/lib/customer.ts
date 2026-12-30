import type { Customer } from '../api/client';

export type CustomerErrors = Partial<Record<keyof Customer, string>>;

export function maskCpf(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  const blocks = [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6, 9)].filter(Boolean).join('.');
  return digits.length > 9 ? `${blocks}-${digits.slice(9)}` : blocks;
}

function checkDigit(digits: string): number {
  const sum = [...digits].reduce(
    (total, digit, index) => total + Number(digit) * (digits.length + 1 - index),
    0,
  );
  return ((sum * 10) % 11) % 10;
}

function isValidCpf(value: string): boolean {
  const cpf = value.replace(/\D/g, '');
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  return checkDigit(cpf.slice(0, 9)) === Number(cpf[9]) && checkDigit(cpf.slice(0, 10)) === Number(cpf[10]);
}

/** Validação para resposta rápida ao usuário. A que protege os dados é a do backend. */
export function validateCustomer({ name, email, cpf }: Customer): CustomerErrors {
  const errors: CustomerErrors = {};
  if (name.trim().length < 3) errors.name = 'Informe seu nome completo.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = 'Informe um e-mail como nome@exemplo.com.';
  if (!isValidCpf(cpf)) errors.cpf = 'Confira os números do CPF.';
  return errors;
}
