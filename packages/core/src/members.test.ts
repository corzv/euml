import { describe, expect, test } from 'vitest';
import { formatMember, parseMember } from './members';

describe('miembros', () => {
  test('atributo con visibilidad, tipo y modificadores', () => {
    const m = parseMember('{static} - total: Money {readOnly}');
    expect(m).toMatchObject({ vis: '-', name: 'total', type: 'Money', isStatic: true, readOnly: true });
    expect(formatMember(m)).toBe('{static} - total: Money {readOnly}');
  });
  test('operación con parámetros y retorno', () => {
    const m = parseMember('{abstract} + pagar(monto: Money, nota: string): void', true);
    expect(m).toMatchObject({ vis: '+', name: 'pagar', params: 'monto: Money, nota: string', type: 'void', isAbstract: true });
    expect(formatMember(m, true)).toBe('{abstract} + pagar(monto: Money, nota: string): void');
  });
  test('texto suelto sin visibilidad ni tipo', () => {
    expect(parseMember('rever')).toMatchObject({ vis: '', name: 'rever', type: '' });
    expect(formatMember(parseMember('validar', true), true)).toBe('validar()');
  });
});
