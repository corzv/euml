// Visitantes con cara y nombre: un avatar ilustrado (DiceBear micah, generado en el navegador, sin red) y un nombre
// inventado ("NutriaCuriosa") que salen del id del visitante, así la misma persona se ve igual en todas las listas.
// Si el visitante entró con su cuenta, se usa su nombre real (o su correo) y el avatar sigue saliendo de su id.
import { useMemo } from 'react';
import { createAvatar } from '@dicebear/core';
import { micah } from '@dicebear/collection';

// Paleta apagada a propósito (el panel es monocromo): piel, pelo y ropa de baja saturación.
const SKIN = ['f1d3c2', 'd9a68d', 'a8705a', '77503f'];
const HAIR = ['2f2a26', '4a3b31', '6f5a48', 'a08b74', '3b3d44', '8c8f94'];
const SHIRT = ['a7b3ab', 'b9ab9c', '9eaab8', 'b6a9ba', 'c3b9a5', '8e9b94'];
const ACCESSORY = ['3b3d44', '8c8f94', 'b9ab9c', 'a7b3ab'];
const SHADOW = ['e7e1da', 'dfe3e8'];

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

const cache = new Map<string, string>();
export function avatarUri(seed: string) {
  const key = seed || '?';
  let uri = cache.get(key);
  if (!uri) {
    uri = createAvatar(micah, {
      seed: key, radius: 50, baseColor: SKIN, hairColor: HAIR, facialHairColor: HAIR, eyebrowsColor: HAIR,
      shirtColor: SHIRT, earringColor: ACCESSORY, glassesColor: ACCESSORY, eyeShadowColor: SHADOW,
    }).toDataUri();
    cache.set(key, uri);
  }
  return uri;
}

// [nombre, género] para que el adjetivo concuerde.
const ANIMALS: [string, 'm' | 'f'][] = [
  ['Nutria', 'f'], ['Zorro', 'm'], ['Búho', 'm'], ['Ardilla', 'f'], ['Colibrí', 'm'], ['Tortuga', 'f'], ['Lince', 'm'], ['Garza', 'f'],
  ['Mapache', 'm'], ['Ballena', 'f'], ['Ajolote', 'm'], ['Jaguar', 'm'], ['Cebra', 'f'], ['Koala', 'm'], ['Foca', 'f'], ['Pingüino', 'm'],
  ['Liebre', 'f'], ['Halcón', 'm'], ['Abeja', 'f'], ['Delfín', 'm'], ['Llama', 'f'], ['Tejón', 'm'], ['Gacela', 'f'], ['Coyote', 'm'],
  ['Iguana', 'f'], ['Panda', 'm'], ['Golondrina', 'f'], ['Castor', 'm'], ['Orca', 'f'], ['Quetzal', 'm'], ['Mariposa', 'f'], ['Erizo', 'm'],
  ['Ocelote', 'm'], ['Cigüeña', 'f'], ['Tucán', 'm'], ['Jirafa', 'f'], ['Armadillo', 'm'], ['Pantera', 'f'], ['Flamenco', 'm'], ['Alpaca', 'f'],
];
// [masculino, femenino]
const TRAITS: [string, string][] = [
  ['curioso', 'curiosa'], ['amable', 'amable'], ['veloz', 'veloz'], ['sereno', 'serena'], ['valiente', 'valiente'], ['astuto', 'astuta'],
  ['tranquilo', 'tranquila'], ['brillante', 'brillante'], ['paciente', 'paciente'], ['audaz', 'audaz'], ['alegre', 'alegre'], ['sabio', 'sabia'],
  ['atento', 'atenta'], ['inquieto', 'inquieta'], ['discreto', 'discreta'], ['risueño', 'risueña'], ['ágil', 'ágil'], ['nocturno', 'nocturna'],
  ['viajero', 'viajera'], ['metódico', 'metódica'], ['creativo', 'creativa'], ['puntual', 'puntual'], ['tenaz', 'tenaz'], ['elegante', 'elegante'],
];

/** Nombre inventado y estable para un visitante anónimo. */
export function visitorAlias(id: string) {
  const h = hash(id);
  const [animal, g] = ANIMALS[h % ANIMALS.length]!;
  const trait = TRAITS[Math.floor(h / ANIMALS.length) % TRAITS.length]!;
  const how = g === 'm' ? trait[0] : trait[1];
  return `${animal}${how[0]!.toUpperCase()}${how.slice(1)}`;
}

/** Cómo se llama un visitante en el panel: su nombre o correo si tiene cuenta; si no, el alias. */
export const personName = (p: { id: string; name?: string | null; email?: string | null }) =>
  p.name || (p.email ? p.email.split('@')[0]! : visitorAlias(p.id));

/** Fondo del disco: uno de seis grises, estable por semilla. */
const bg = (seed: string) => (hash(`${seed}:bg`) % 6) + 1;

export function Avatar({ seed, size = 32, live, title }: { seed: string; size?: number; live?: boolean; title?: string }) {
  const src = useMemo(() => avatarUri(seed), [seed]);
  return (
    <span className={`avatar bg${bg(seed)}${live ? ' live' : ''}`} style={{ width: size, height: size }} title={title} aria-hidden={!title || undefined}>
      <img src={src} alt="" draggable={false} />
    </span>
  );
}

/** Pila de avatares solapados con "+N" al final. */
export function AvatarStack({ seeds, max = 5, size = 28 }: { seeds: string[]; max?: number; size?: number }) {
  const shown = seeds.slice(0, max);
  const rest = seeds.length - shown.length;
  return (
    <span className="avatar-stack">
      {shown.map((s) => <Avatar key={s} seed={s} size={size} />)}
      {rest > 0 && <span className="more" style={{ height: size, minWidth: size }}>+{rest}</span>}
    </span>
  );
}
