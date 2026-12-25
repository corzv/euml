// Búsqueda: el campo de las listas (espera a que se deje de escribir) y el buscador general de Ctrl K.
import { Empty } from './art';
import { useEffect, useState } from 'react';
import { api } from './api';
import { Dialog, Ico, Person, personId, TZ, type Someone } from './kit';
import { go, SECTIONS, type Section } from './nav';

export function Search({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [text, setText] = useState(value);
  useEffect(() => { const t = setTimeout(() => onChange(text.trim()), 250); return () => clearTimeout(t); }, [text]);
  return <input className="q" type="search" placeholder={placeholder} aria-label={placeholder} value={text} onChange={(e) => setText(e.target.value)} />;
}

export function Palette({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState('');
  const [people, setPeople] = useState<(Someone & { who: string })[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let on = true;
    const t = setTimeout(() => {
      api<{ rows: (Someone & { who: string })[] }>('/admin/list', { kind: 'people', days: 90, tz: TZ, q: text.trim(), filter: 'all', board: false, limit: 7, offset: 0 })
        .then((r) => { if (on) { setPeople(r.rows); setFailed(false); } }, () => { if (on) setFailed(true); });
    }, text ? 200 : 0);
    return () => { on = false; clearTimeout(t); };
  }, [text]);
  const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const sections = SECTIONS.filter(([, l]) => plain(l).includes(plain(text.trim())));
  const open = (s: Section, id?: string) => { onClose(); go(s, id); };
  const move = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>('input,li button')], i = all.indexOf(document.activeElement as HTMLElement);
    all[Math.max(0, Math.min(all.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus();
  };
  return (
    <Dialog onClose={onClose} className="cmd">
      <div onKeyDown={move}>
        <input autoFocus placeholder="Escribe un nombre, un correo o una sección" aria-label="Buscar en el panel" value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { if (sections.length && text) open(sections[0]![0]); else if (people[0]) open('people', personId(people[0])); } }} />
        <ul>
          {sections.map(([k, l, i]) => <li key={k}><button type="button" onClick={() => open(k)}><Ico name={i} /><span>{l}</span><small>Sección</small></button></li>)}
          {people.map((p) => <li key={p.who}><button type="button" onClick={() => open('people', personId(p))}><Person p={p} size={28} /><small>{p.user_id ? 'Cuenta' : 'Visitante'}</small></button></li>)}
          {failed && <li><Empty art="error" row title="No se pudo buscar"><p>Revisa tu conexión y escribe de nuevo.</p></Empty></li>}
          {!failed && !sections.length && !people.length && <li><Empty art="search" row title="Nada con ese nombre"><p>Prueba con parte del correo, una ciudad o el nombre de una sección.</p></Empty></li>}
        </ul>
      </div>
    </Dialog>
  );
}
