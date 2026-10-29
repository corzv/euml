import { describe, expect, it } from 'vitest';
import { parseDocument, toNotation } from '@euml/core';
import { boxLayout, nodeBox, paint, routes, stringify } from './index';

// Un diagrama de clases chico que usa las cinco cajas y las siete relaciones UML.
const doc = parseDocument({
  euml: '0.3',
  title: 'Pedidos',
  model: {
    elements: {
      pedido: { stereotype: 'class', name: 'Pedido', attributes: ['- id: UUID', '- estado: Estado'], operations: ['+ pagar(): void', '+ total(): Money'] },
      linea: { stereotype: 'class', name: 'LineaPedido', attributes: ['- cantidad: int'] },
      pago: { stereotype: 'interface', name: 'Pago', operations: ['+ cobrar(m: Money): Recibo'] },
      tarjeta: { stereotype: 'class', name: 'PagoConTarjeta', operations: ['+ cobrar(m: Money): Recibo'] },
      estado: { stereotype: 'enumeration', name: 'Estado', literals: ['PENDIENTE', 'PAGADO', 'CANCELADO'] },
      money: { stereotype: 'datatype', name: 'Money', attributes: ['monto: decimal', 'moneda: string'] },
      cliente: { stereotype: 'class', name: 'Cliente', abstract: true },
      p1: { stereotype: 'object', name: 'p1 : Pedido', attributes: ['total = 120'] },
    },
    connectors: {
      c1: { type: 'composition', from: 'linea', to: 'pedido', fromEnd: '1..*', toEnd: '1' },
      c2: { type: 'realization', from: 'tarjeta', to: 'pago' },
      c3: { type: 'navigation', from: 'pedido', to: 'estado' },
      c4: { type: 'dependency', from: 'pedido', to: 'pago', label: '«use»' },
      c5: { type: 'association', from: 'cliente', to: 'pedido', fromEnd: '1', toEnd: '0..*' },
      c6: { type: 'aggregation', from: 'money', to: 'pedido' },
      c7: { type: 'generalization', from: 'p1', to: 'cliente' },
    },
  },
  views: {
    main: {
      name: 'Principal',
      presentation: 'none',
      nodes: {
        cliente: { x: 0, y: 0 }, pedido: { x: 300, y: 0 }, estado: { x: 600, y: 0 },
        linea: { x: 300, y: 220 }, pago: { x: 600, y: 220 }, tarjeta: { x: 600, y: 400 },
        money: { x: 0, y: 220 }, p1: { x: 0, y: -200 },
      },
    },
  },
});

describe('cajas y relaciones UML', () => {
  it('la caja crece con sus compartimentos y su texto', () => {
    const b = boxLayout(doc.model.elements.pedido!, 'none')!;
    expect(b.dividers).toHaveLength(2);
    expect(b.rows.map((r) => r.text)).toEqual(['- id: UUID', '- estado: Estado', '+ pagar(): void', '+ total(): Money']);
    expect(b.w).toBeGreaterThanOrEqual(120);
    const vacia = boxLayout(doc.model.elements.cliente!, 'none')!;
    expect(boxLayout(doc.model.elements.pedido!)).toBeNull();
    expect(vacia.h).toBeLessThan(b.h);
    expect(boxLayout({ stereotype: 'ai:agent', name: 'agente' })).toBeNull();
    expect(boxLayout({ stereotype: 'note', name: 'solo pagos con tarjeta' })!.frame).toBe('note');
  });

  it('los conectores tocan el borde de la caja', () => {
    const r = routes(doc, doc.views.main!).find((x) => x.id === 'c3')!;
    const b = boxLayout(doc.model.elements.pedido!, 'none')!;
    expect(r.points[0]![0]).toBe(300 + b.w / 2);
    const box = nodeBox(doc.model.elements.pedido!, { x: 300, y: 0, presentation: 'none' });
    expect(box.right - box.left).toBe(b.w + 12);
  });

  it('pinta puntas, extremos y nombres según la relación', () => {
    const svg = stringify(paint(doc, { legend: true }));
    expect(svg).toContain('class="hdt"');
    expect(svg).toContain('class="hdf"');
    expect(svg).toContain('class="e e-dash"');
    expect(svg).toContain('>0..*</text>');
    expect(svg).toContain('class="cnm abs"');
    expect(svg).toContain('class="cnm und"');
    expect(svg).toContain('«interface»');
  });

  it('la notación lleva miembros y extremos', () => {
    const text = toNotation(doc);
    expect(text).toContain('  class       pedido {\n    - id: UUID');
    expect(text).toContain('linea "1..*" --* "1" pedido');
  });
});

describe('presentación de estereotipos y ensamble', () => {
  const base = (presentation?: 'icon' | 'decoration' | 'label' | 'none') => parseDocument({
    euml: '0.3', title: 'p',
    model: {
      elements: {
        agente: { stereotype: 'ai:agent', name: 'agente de soporte' },
        db: { stereotype: 'datastore', name: 'pedidos', host: 'postgres' },
        web: { stereotype: 'client:web', name: 'tienda' },
        cliente: { stereotype: 'actor', name: 'cliente' },
      },
      connectors: { c1: { type: 'assembly', from: 'web', to: 'agente', label: 'Chat' } },
    },
    views: { main: { name: 'v', presentation, nodes: { agente: { x: 300, y: 0 }, db: { x: 300, y: 200, presentation: 'icon' }, web: { x: 0, y: 0 }, cliente: { x: -200, y: 0 } } } },
  });

  it('el ícono sigue igual si no se elige otra presentación', () => {
    expect(boxLayout(base().model.elements.agente!)).toBeNull();
  });

  it('cada modo arma la caja de su metaclase', () => {
    const el = base().model.elements.agente!;
    expect(boxLayout(el, 'label')!.head.map((r) => r.text)).toEqual(['«ai:agent»', 'agente de soporte']);
    expect(boxLayout(el, 'label')!.glyph).toBe('component');
    expect(boxLayout(el, 'decoration')!.glyph).toBe('icon');
    expect(boxLayout(el, 'none')!.head.map((r) => r.text)).toEqual(['agente de soporte']);
    expect(boxLayout({ stereotype: 'datastore', name: 'pedidos' }, 'none')!.frame).toBe('node');
    expect(boxLayout({ stereotype: 'package', name: 'pagos' }, 'label')!.frame).toBe('package');
    expect(boxLayout({ stereotype: 'ai:tool', name: 'buscar' }, 'none')!.head[0]!.text).toBe('«interface»');
  });

  it('el nodo puede conservar su ícono aunque el diagrama cambie', () => {
    const svg = stringify(paint(base('none')));
    expect(svg).toContain('class="cbox"');
    expect(svg).toContain('data-icon="db"');
    expect(svg).not.toContain('«actor»');
  });

  it('el ensamble pinta bola, enchufe y puertos', () => {
    const svg = stringify(paint(base('label')));
    expect(svg).toContain('class="ball"');
    expect(svg.match(/class="port"/g)).toHaveLength(2);
  });
});

describe('fase 3: robustez, casos de uso y notas', () => {
  it('el caso de uso crece con su texto y la nota no cambia con la presentación', () => {
    const uc = boxLayout({ stereotype: 'usecase', name: 'Solicitar reembolso de un pedido entregado' }, 'none')!;
    expect(uc.frame).toBe('ellipse');
    expect(uc.head.map((r) => r.text)).toEqual(['Solicitar reembolso', 'de un pedido', 'entregado']);
    expect(boxLayout({ stereotype: 'usecase', name: 'Pagar' })).toBeNull();
    expect(boxLayout({ stereotype: 'note', name: 'x' }, 'icon')!.frame).toBe('note');
    expect(boxLayout({ stereotype: 'boundary', name: 'pantalla' }, 'label')!.head[0]!.text).toBe('«boundary»');
  });

  it('include y extend muestran su palabra clave sin etiqueta', () => {
    const d = parseDocument({ euml: '0.3', title: 'u', model: { elements: { a: { stereotype: 'usecase', name: 'Pagar' }, b: { stereotype: 'usecase', name: 'Validar' } },
      connectors: { c: { type: 'include', from: 'a', to: 'b' } } }, views: { main: { name: 'v', nodes: { a: { x: 0, y: 0 }, b: { x: 300, y: 0 } } } } });
    expect(stringify(paint(d))).toContain('>«include»</text>');
  });
});

describe('fases 4 y 5: secuencia, actividad y estados', () => {
  const seq = parseDocument({
    euml: '0.3', title: 's',
    model: {
      elements: { u: { stereotype: 'actor', name: 'cliente' }, a: { stereotype: 'ai:agent', name: 'agente' }, t: { stereotype: 'ai:tool', name: 'tool', destroy: true } },
      connectors: {
        m1: { type: 'sync', from: 'u', to: 'a', label: 'pregunta' },
        m3: { type: 'reply', from: 'a', to: 'u', label: 'respuesta', order: 3 },
        m2: { type: 'tool', from: 'a', to: 't', order: 2 },
      },
    },
    views: { main: { name: 'v', kind: 'sequence', nodes: { u: { x: 0, y: 120 }, a: { x: 200, y: -40 }, t: { x: 400, y: 0 } } } },
  });

  it('ordena los mensajes y alinea a los participantes', () => {
    const rs = routes(seq, seq.views.main!);
    expect(rs.map((r) => r.id)).toEqual(['m2', 'm3', 'm1']);
    const ys = rs.map((r) => r.points[0]![1]);
    expect(ys[0]! < ys[1]! && ys[1]! < ys[2]!).toBe(true);
    expect(rs.every((r) => r.points[0]![1] === r.points[1]![1])).toBe(true);
    const svg = stringify(paint(seq));
    expect(svg.match(/class="life"/g)).toHaveLength(3);
    expect(svg).toContain('class="act"');
    expect(svg).toContain('class="destroy"');
  });

  it('los nodos de control tienen su forma en todas las presentaciones', () => {
    for (const mode of ['icon', 'none'] as const) {
      expect(boxLayout({ stereotype: 'decision', name: '' }, mode)!.frame).toBe('pseudo');
      expect(boxLayout({ stereotype: 'fork', name: '' }, mode)!.w).toBeGreaterThan(boxLayout({ stereotype: 'fork', name: '' }, mode)!.h);
    }
    const state = boxLayout({ stereotype: 'state', name: 'Pagado', activities: ['entry / emitir'] }, 'none')!;
    expect(state.radius).toBe(10);
    expect(state.rows[0]!.text).toBe('entry / emitir');
    expect(boxLayout({ stereotype: 'action', name: 'Cobrar' }, 'none')!.h).toBe(40);
  });
});
