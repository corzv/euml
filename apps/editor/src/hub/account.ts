// Cuenta y preferencias mientras no haya inicio de sesión: un nombre para mostrar, la semilla de su avatar y el marco
// por defecto de los proyectos nuevos, guardados en este navegador.
import { create } from 'zustand';
import { createAvatar } from '@dicebear/core';
import { micah } from '@dicebear/collection';
import type { Framework } from './frameworks';

interface Account { name: string; framework: Framework['id']; seed: string }
const KEY = 'euml.account';
const fresh = () => Math.random().toString(36).slice(2, 10);
const read = (): Account => {
  let a: Account;
  try { a = { name: '', framework: 'kruchten', seed: '', ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { a = { name: '', framework: 'kruchten', seed: '' }; }
  // Cada usuario tiene su imagen desde la primera visita; la semilla no cambia aunque cambie el nombre.
  if (!a.seed) { a.seed = fresh(); try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* sin almacenamiento */ } }
  return a;
};

export const useAccount = create<Account & { set: (p: Partial<Account>) => void }>()((set, get) => ({
  ...read(),
  set: (p) => {
    set(p);
    const { name, framework, seed } = { ...get(), ...p };
    try { localStorage.setItem(KEY, JSON.stringify({ name, framework, seed })); } catch { /* sin almacenamiento */ }
  },
}));

const cache = new Map<string, string>();
/** Avatar Micah de DiceBear en escala de grises, como data URI; el mismo para la misma semilla. */
export const avatarUri = (seed: string) => {
  let uri = cache.get(seed);
  if (!uri) {
    uri = createAvatar(micah, { seed, backgroundColor: ['dcdcd8', 'e8e8e4', 'c6c6c0'], backgroundType: ['solid'] }).toDataUri();
    cache.set(seed, uri);
  }
  return uri;
};
