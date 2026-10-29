import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ICON_NAMES, iconSvg } from './index';
import { Connect, Icon } from './react';

// Vite resuelve import.meta.glob al cargar la prueba.
declare global {
  interface ImportMeta { glob(pattern: string): Record<string, unknown> }
}

describe('@euml/icons', () => {
  it('los datos generados están al día con svg/', () => {
    const files = Object.keys(import.meta.glob('../svg/*.svg')).map((f) => f.slice(7, -4)).sort();
    expect(ICON_NAMES).toEqual(files);
  });

  it('contorno por defecto, sin máscara', () => {
    const svg = iconSvg('lock');
    expect(svg).toContain('fill="none"');
    expect(svg).not.toContain('<mask');
    expect(svg).toContain('aria-hidden="true"');
  });

  it('filled rellena las piezas sólidas y recorta los detalles', () => {
    const svg = iconSvg('lock', { filled: true });
    expect(svg).toMatch(/<rect fill="currentColor"|<rect x="5"[^>]*fill="currentColor"/);
    expect(svg).toContain('<mask id="euml-icon-cut-');
    expect(svg).toMatch(/<g mask="url\(#euml-icon-cut-\d+\)">/);
  });

  it('los puntos siempre van llenos', () => {
    expect(iconSvg('help')).toContain('fill="currentColor" stroke="none"');
  });

  it('React pinta lo mismo que el texto', () => {
    const react = renderToStaticMarkup(<Icon name="connect" size={18} />).replace(/<(\w+)((?:\s[^<>]*)?)><\/\1>/g, '<$1$2/>');
    expect(react).toBe(iconSvg('connect', { size: 18 }).replace(' xmlns="http://www.w3.org/2000/svg"', ''));
    expect(renderToStaticMarkup(<Connect size={18} />)).toBe(renderToStaticMarkup(<Icon name="connect" size={18} />));
  });

  it('con etiqueta deja de estar oculto', () => {
    expect(iconSvg('search', { label: 'Buscar' })).toContain('role="img" aria-label="Buscar"');
  });
});
