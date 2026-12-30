import { describe, expect, it } from 'vitest';
import { maskCpf, validateCustomer } from '../src/lib/customer';

describe('maskCpf', () => {
  it.each([
    ['', ''],
    ['529', '529'],
    ['5299', '529.9'],
    ['5299822', '529.982.2'],
    ['529982247', '529.982.247'],
    ['5299822472', '529.982.247-2'],
    ['52998224725', '529.982.247-25'],
    ['529.982.247-259', '529.982.247-25'],
    ['abc529', '529'],
  ])('formata "%s" como "%s"', (input, expected) => {
    expect(maskCpf(input)).toBe(expected);
  });
});

describe('validateCustomer', () => {
  const valid = { name: 'Ana Teste', email: 'ana@example.com', cpf: '529.982.247-25' };

  it('aceita dados válidos', () => {
    expect(validateCustomer(valid)).toEqual({});
  });

  it('aponta cada campo inválido', () => {
    expect(Object.keys(validateCustomer({ name: ' ', email: 'ana@', cpf: '111.111.111-11' }))).toEqual([
      'name',
      'email',
      'cpf',
    ]);
    expect(validateCustomer({ ...valid, cpf: '529.982.247-24' })).toHaveProperty('cpf');
  });
});
