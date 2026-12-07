// Atributos y operaciones de una clase como lista: un renglón por miembro con su visibilidad (un clic la cambia),
// nombre, parámetros (operaciones) y tipo, y un menú con estático, abstracta, solo lectura, mover, asociación y eliminar.
// Se guarda como siempre, un texto UML por miembro (+ pagar(monto: Money): void); "Texto" vuelve al cuadro de antes.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { VISIBILITIES, VISIBILITY_NAMES, emptyMember, formatMember, parseMember, type Member, type Visibility } from '@euml/core';
import { Ic } from './icons';
import { useEditor } from './store';
import { Menu, MenuItem } from './ui';
import { t } from './i18n';

const next = (v: Member['vis']): Visibility => VISIBILITIES[(VISIBILITIES.indexOf(v as Visibility) + 1) % VISIBILITIES.length]!;

export function MemberList({ label, value, operation, onChange, toAssociation, Text }: {
  label: string;
  value: readonly string[];
  operation: boolean;
  onChange: (lines: string[] | undefined) => void;
  /** Si el tipo es otra clase del diagrama: convierte el atributo en una asociación hacia ella. */
  toAssociation?: (m: Member, index: number) => (() => void) | null;
  /** El editor de texto de antes, para el modo Texto. */
  Text: () => ReactNode;
}) {
  const [text, setText] = useState(false);
  // Renglones locales: permiten uno vacío mientras se escribe sin guardarlo todavía.
  const saved = value.join('\n');
  const [rows, setRows] = useState<Member[]>(() => value.map((l) => parseMember(l, operation)));
  const last = useRef(saved);
  useEffect(() => {
    if (saved === last.current) return;
    last.current = saved;
    setRows(value.map((l) => parseMember(l, operation)));
  }, [saved, value, operation]);

  const names = useRef<(HTMLInputElement | null)[]>([]);
  const [focus, setFocus] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (focus === null) return;
    names.current[focus]?.focus();
    setFocus(null);
  }, [focus, rows]);

  const commit = (list: Member[], history = false) => {
    if (history) useEditor.getState().checkpoint();
    setRows(list);
    const lines = list.filter((m) => m.name.trim()).map((m) => formatMember(m, operation));
    last.current = lines.join('\n');
    onChange(lines.length ? lines : undefined);
  };
  const patch = (i: number, p: Partial<Member>, history = false) => commit(rows.map((m, k) => (k === i ? { ...m, ...p } : m)), history);
  const insert = (at: number) => { const list = [...rows]; list.splice(at, 0, emptyMember(operation)); setRows(list); setFocus(at); };
  const remove = (i: number) => commit(rows.filter((_, k) => k !== i), true);
  const move = (i: number, d: -1 | 1) => { const list = [...rows]; [list[i], list[i + d]] = [list[i + d]!, list[i]!]; commit(list, true); };

  return (
    <div className="fld mlist">
      <div className="mhead">
        <span>{label}</span>
        <button type="button" className="mtext" aria-pressed={text} onClick={() => setText(!text)}>{t('Texto')}</button>
      </div>
      {text ? Text() : (
        <>
          {rows.map((m, i) => (
            <div key={i} className={operation ? 'mrow op' : 'mrow'}>
              <button type="button" className="mvis" title={m.vis ? t('{0}. Clic para cambiar', VISIBILITY_NAMES[m.vis]) : t('Sin visibilidad. Clic para poner una')}
                aria-label={t('Visibilidad: {0}', m.vis ? VISIBILITY_NAMES[m.vis] : t('ninguna'))} onClick={() => patch(i, { vis: next(m.vis) }, true)}>
                {m.vis || '·'}
              </button>
              <input ref={(el) => { names.current[i] = el; }} className={['mname', m.isStatic && 'und', m.isAbstract && 'abs'].filter(Boolean).join(' ')}
                value={m.name} placeholder={t('nombre')} aria-label={t('Nombre')} spellCheck={false}
                onFocus={() => useEditor.getState().checkpoint()}
                onChange={(e) => {
                  // Escribir + - # ~ al empezar pone la visibilidad en lugar del carácter.
                  const v = e.target.value;
                  if (!m.name && v.length === 1 && (VISIBILITIES as readonly string[]).includes(v)) patch(i, { vis: v as Visibility });
                  else patch(i, { name: v });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); insert(i + 1); }
                  else if (e.key === 'Backspace' && !m.name && !m.type && !(m.params ?? '')) { e.preventDefault(); remove(i); setFocus(Math.max(0, i - 1)); }
                }} />
              {operation && (
                <>
                  <span className="mpunct po">(</span>
                  <input className="mparams" value={m.params ?? ''} placeholder={t('parámetros')} aria-label={t('Parámetros')} spellCheck={false}
                    onFocus={() => useEditor.getState().checkpoint()} onChange={(e) => patch(i, { params: e.target.value })}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); insert(i + 1); } }} />
                  <span className="mpunct pc">)</span>
                </>
              )}
              <span className="mpunct pk">:</span>
              <input className="mtype" value={m.type} placeholder={t('tipo')} aria-label={t('Tipo')} spellCheck={false}
                onFocus={() => useEditor.getState().checkpoint()} onChange={(e) => patch(i, { type: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); insert(i + 1); } }} />
              <Menu label={t('Más opciones')} trigger={<Ic k="menu" />}>
                <MenuItem checked={m.isStatic} onClick={() => patch(i, { isStatic: !m.isStatic }, true)}>{t('Estático')}</MenuItem>
                {operation
                  ? <MenuItem checked={m.isAbstract} onClick={() => patch(i, { isAbstract: !m.isAbstract }, true)}>{t('Abstracta')}</MenuItem>
                  : <MenuItem checked={m.readOnly} onClick={() => patch(i, { readOnly: !m.readOnly }, true)}>{t('Solo lectura')}</MenuItem>}
                <hr />
                {VISIBILITIES.map((v) => <MenuItem key={v} checked={m.vis === v} note={v} onClick={() => patch(i, { vis: v }, true)}>{VISIBILITY_NAMES[v][0]!.toUpperCase() + VISIBILITY_NAMES[v].slice(1)}</MenuItem>)}
                <hr />
                <MenuItem disabled={i === 0} onClick={() => move(i, -1)}>{t('Subir')}</MenuItem>
                <MenuItem disabled={i === rows.length - 1} onClick={() => move(i, 1)}>{t('Bajar')}</MenuItem>
                {(() => { const run = !operation && toAssociation?.(m, i); return run ? <MenuItem onClick={run}>{t('Convertir en asociación')}</MenuItem> : null; })()}
                <MenuItem onClick={() => remove(i)}>{t('Eliminar')}</MenuItem>
              </Menu>
            </div>
          ))}
          <button type="button" className="madd" onClick={() => insert(rows.length)}><Ic k="plus" />{operation ? t('Agregar operación') : t('Agregar atributo')}</button>
        </>
      )}
    </div>
  );
}
