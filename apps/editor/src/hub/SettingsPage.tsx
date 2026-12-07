// Configuración: una columna centrada con la cabecera de la cuenta (avatar, nombre, correo y lo conectado), pestañas
// subrayadas y, en cada una, tarjetas con los campos en dos columnas. La pestaña abierta va en la dirección (?t=),
// así un enlace (la vuelta de Stripe, conectar GitHub) abre la que toca.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Ic, type IconName } from '../icons';
import { SITE_URL } from '../load';
import { applyTheme, readTheme, themeFrom, THEMES, type ThemeChoice } from '../theme';
import { cloudEnabled } from '../cloud/client';
import { openAuth, toast } from '../cloud/CloudUI';
import { ApiTab, PlanTab, SecurityTab, SignInCard, TeamTab, UploadLocalCard } from '../cloud/Settings';
import { GitHubMark, GoogleColor, MailMark } from '../cloud/brands';
import { PLAN_NAMES, useSession } from '../cloud/session';
import { avatarUri, useAccount } from './account';
import { FRAMEWORKS } from './frameworks';
import { Card, Field, Grid, Row } from './settingsUi';
import { TitleBlock } from './TitleBlock';
import { useWorkspace } from './workspace';

type Tab = 'profile' | 'security' | 'plan' | 'team' | 'preferences' | 'data' | 'api';
const TABS: [Tab, string, IconName][] = [
  ['profile', 'Perfil', 'properties'], ['security', 'Seguridad', 'lock'], ['plan', 'Plan', 'tag'], ['team', 'Equipo', 'connect'],
  ['preferences', 'Preferencias', 'theme'], ['data', 'Datos', 'download'], ['api', 'API', 'code'],
];
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } } };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** Semillas de avatar parecidas a una base: la misma tanda da las mismas opciones. */
const variants = (base: string, batch: number) => Array.from({ length: 7 }, (_, k) => `${base.split('~')[0]}~${batch}${k}`);

function initialTab(): Tab {
  const q = new URLSearchParams(location.search);
  if (q.get('billing')) return 'plan';
  const t = q.get('t');
  return TABS.some(([k]) => k === t) ? (t as Tab) : 'profile';
}

export function SettingsPage() {
  const acc = useAccount(), session = useSession();
  const user = session.user, ws = session.current();
  const signedIn = cloudEnabled && !!user;
  const shown = TABS.filter(([k]) => (k === 'security' ? signedIn : k === 'plan' || k === 'api' ? signedIn && !!ws : k === 'team' ? signedIn && ws?.kind === 'team' : true));
  const [tab, setTab] = useState<Tab>(initialTab);
  const current = shown.some(([k]) => k === tab) ? tab : 'profile';
  const pick = (t: Tab) => {
    setTab(t);
    const u = new URL(location.href);
    if (t === 'profile') u.searchParams.delete('t'); else u.searchParams.set('t', t);
    history.replaceState(null, '', u);
  };

  // Subrayado que se desliza a la pestaña elegida.
  const bar = useRef<HTMLDivElement>(null);
  const [ind, setInd] = useState<{ left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const b = bar.current?.querySelector<HTMLElement>(`[data-tab="${current}"]`);
    if (b) setInd({ left: b.offsetLeft, width: b.offsetWidth });
  }, [current, shown.length]);

  // Los métodos con que entra, con el logotipo de cada uno (en el orden de Seguridad).
  const has = new Set((user?.identities ?? []).map((i) => i.provider));
  const methods = ([['github', <GitHubMark />, 'GitHub'], ['google', <GoogleColor />, 'Google'], ['email', <MailMark />, 'Correo y contraseña']] as const).filter(([k]) => has.has(k));
  const name = acc.name.trim() || (user?.email?.split('@')[0] ?? 'Sin nombre');

  return (
    <div className="epage">
      <div className="set">
        <header className="set-head">
          <span className="set-av"><img src={avatarUri(acc.seed)} alt="" /></span>
          <span className="set-who">
            <h1>{name}</h1>
            <span className="smono">{user?.email ?? 'Sin cuenta: se guarda en este navegador'}</span>
          </span>
          {signedIn && (
            <TitleBlock label="Tu cuenta" items={[
              ['Plan', ws ? PLAN_NAMES[ws.plan] : 'Gratis'],
              ['Espacios', session.workspaces.length],
              ['Entras con', <span className="tb-marks">{methods.map(([k, mark, title]) => <span key={k} title={title}>{mark}</span>)}</span>],
            ]} />
          )}
          {cloudEnabled && !user && <button type="button" className="hbtn" onClick={() => openAuth()}>Iniciar sesión</button>}
        </header>

        <div className="set-tabs" role="tablist" aria-label="Secciones" ref={bar}>
          {shown.map(([k, label, icon]) => (
            <button key={k} type="button" role="tab" data-tab={k} aria-selected={current === k} className={current === k ? 'on' : ''} onClick={() => pick(k)}>
              <Ic k={icon} />{label}
            </button>
          ))}
          {ind && <i className="set-ind" style={{ transform: `translateX(${ind.left}px)`, width: ind.width }} />}
        </div>

        <div className="set-body" key={current}>
          {current === 'profile' && <ProfileTab />}
          {current === 'security' && <SecurityTab />}
          {current === 'plan' && ws && <PlanTab ws={ws} />}
          {current === 'team' && ws && <TeamTab ws={ws} />}
          {current === 'preferences' && <PreferencesTab />}
          {current === 'data' && <DataTab />}
          {current === 'api' && ws && <ApiTab ws={ws} />}
        </div>
      </div>
    </div>
  );
}

function ProfileTab() {
  const acc = useAccount(), session = useSession();
  const [batch, setBatch] = useState(0);
  // La tanda de opciones se fija al abrir: elegir una no la cambia (si no, la elegida se movería de lugar).
  const [base] = useState(acc.seed);
  const options = [base, ...variants(base, batch)];
  if (!options.includes(acc.seed)) options[0] = acc.seed;
  const email = session.user?.email;
  return (
    <>
      <Card icon="properties" title="Perfil" note={cloudEnabled && session.user ? 'Tu perfil es el mismo en todos tus espacios; el rol es de cada espacio.' : 'Sin cuenta, tu perfil vive en este navegador.'}>
        <Field label="Avatar" wide help="Elige una variación; con Otras ves más.">
          <span className="sav">
            {options.map((s) => (
              <button key={s} type="button" className={s === acc.seed ? 'on' : ''} aria-pressed={s === acc.seed} aria-label="Usar este avatar" onClick={() => acc.set({ seed: s })}>
                <img src={avatarUri(s)} alt="" />
              </button>
            ))}
            <button type="button" className="sav-more" onClick={() => setBatch((b) => b + 1)}><Ic k="swap" />Otras</button>
          </span>
        </Field>
        <Grid>
          <Field label="Nombre" help="Así te saluda el inicio y te ven en tu equipo.">
            <input className="hinput" value={acc.name} placeholder="Tu nombre" maxLength={80} onChange={(e) => acc.set({ name: e.target.value })} />
          </Field>
          <Field label="Correo" help={email ? 'Es tu identidad para entrar. Los métodos están en Seguridad.' : cloudEnabled ? 'Inicia sesión para tener uno y guardar en la nube.' : 'Llega con el inicio de sesión.'}>
            <input className="hinput" value={email ?? ''} placeholder="Sin cuenta" readOnly />
          </Field>
        </Grid>
      </Card>
      {cloudEnabled && !session.user && <SignInCard />}
      {!cloudEnabled && (
        <Card icon="tag" title="Plan" text="Gratis. Pro Personal y Team llegan con el inicio de sesión.">
          <Row title="Planes de eUML" text="Diagramas ilimitados en la nube, PNG, SVG y PDF, y equipos."><a className="hbtn ghost" href={`${SITE_URL}/pricing`}>Ver planes</a></Row>
        </Card>
      )}
    </>
  );
}

function PreferencesTab() {
  const acc = useAccount();
  const [theme, setTheme] = useState<ThemeChoice>(readTheme());
  useEffect(() => applyTheme(theme), [theme]);
  const [tips, setTips] = useState(() => store.get('euml.hub.suggest') !== 'off');
  return (
    <>
      <Card icon="theme" title="Apariencia" note="El tema también se cambia desde el menú de la cuenta y en el editor.">
        <Grid>
          <Field label="Tema" help="Según la hora: claro de 7 a 19 h y oscuro el resto.">
            <span className="eseg" role="group" aria-label="Tema">{THEMES.map(([t, l]) => <button key={t} type="button" aria-pressed={theme === t} onClick={(e) => { themeFrom(e); setTheme(t); }}>{l[0]!.toUpperCase() + l.slice(1)}</button>)}</span>
          </Field>
        </Grid>
      </Card>
      <Card icon="library" title="Proyectos">
        <Grid>
          <Field label="Marco para proyectos nuevos" wide help={FRAMEWORKS.find((f) => f.id === acc.framework)?.summary ?? 'El que aparece elegido en el asistente.'}>
            <span className="eseg" role="group" aria-label="Marco">{FRAMEWORKS.map((f) => <button key={f.id} type="button" aria-pressed={acc.framework === f.id} onClick={() => acc.set({ framework: f.id })}>{f.name}</button>)}</span>
          </Field>
          <Field label="Sugerir tipos por vista" wide help="La fila bajo las pestañas de un proyecto con los diagramas que suelen ir en cada vista.">
            <span className="eseg" role="group" aria-label="Sugerencias">
              <button type="button" aria-pressed={tips} onClick={() => { setTips(true); store.set('euml.hub.suggest', 'on'); }}>Sí</button>
              <button type="button" aria-pressed={!tips} onClick={() => { setTips(false); store.set('euml.hub.suggest', 'off'); }}>No</button>
            </span>
          </Field>
        </Grid>
      </Card>
    </>
  );
}

function DataTab() {
  const ws = useWorkspace(), session = useSession();
  const file = useRef<HTMLInputElement>(null);
  const backup = () => {
    const url = URL.createObjectURL(new Blob([ws.exportAll()], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `euml-respaldo-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const where = cloudEnabled && session.user && session.current() ? `de ${session.current()!.name}` : 'de este navegador';
  return (
    <>
      <Card icon="download" title="Respaldo" text={`Todos los proyectos y diagramas ${where} en un archivo .json.`} note="Importar agrega lo del archivo; no borra lo que ya tienes.">
        <Row title="Descargar respaldo" text="Para no perder nada o pasarlo a otra computadora.">
          <button type="button" className="hbtn ghost" onClick={backup}><Ic k="download" />Descargar</button>
        </Row>
        <Row title="Importar un respaldo" text="Un archivo que descargaste antes desde aquí.">
          <button type="button" className="hbtn ghost" onClick={() => file.current?.click()}><Ic k="upload" />Importar</button>
        </Row>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try { toast(`Se importaron ${plural(ws.importAll(await f.text()), 'diagrama', 'diagramas')}.`); } catch { toast('Ese archivo no es un respaldo de eUML.'); }
          e.target.value = '';
        }} />
      </Card>
      {cloudEnabled && session.user && <UploadLocalCard />}
    </>
  );
}
