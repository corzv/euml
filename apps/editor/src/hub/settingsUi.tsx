// Piezas de la página de Configuración: tarjeta con cabecera (ícono, título y descripción), campos con su etiqueta arriba
// y su ayuda abajo en una retícula de dos columnas, y renglones para listas (métodos para entrar, llaves, personas).
import type { ReactNode } from 'react';
import { Ic, type IconName } from '../icons';

export function Card({ icon, title, text, aside, note, children }: { icon: IconName; title: string; text?: ReactNode; aside?: ReactNode; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="scard">
      <header>
        <span className="sic"><Ic k={icon} /></span>
        <span className="sh"><h2>{title}</h2>{text && <p>{text}</p>}</span>
        {aside}
      </header>
      <div className="sbody">{children}</div>
      {note && <p className="snote">{note}</p>}
    </section>
  );
}

/** Retícula de campos: dos columnas en pantallas anchas, una en angostas. */
export const Grid = ({ children }: { children: ReactNode }) => <div className="sgrid">{children}</div>;

export function Field({ label, help, wide, children }: { label: string; help?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? 'sfield wide' : 'sfield'}>
      <span className="slabel">{label}</span>
      {children}
      {help && <small>{help}</small>}
    </div>
  );
}

/** Renglón de una lista: lo que es a la izquierda (con un ícono o imagen opcional) y sus acciones a la derecha. */
export function Row({ lead, title, text, children }: { lead?: ReactNode; title: ReactNode; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="srow">
      {lead}
      <span className="stext"><b>{title}</b>{text && <small>{text}</small>}</span>
      {children && <span className="sact">{children}</span>}
    </div>
  );
}
