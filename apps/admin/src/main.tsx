// Sentry va primero, para capturar también lo que falle al cargar.
import { Sentry } from './sentry';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@euml/tokens/fonts.css';
import '@euml/tokens/tokens.css';
import './admin.css';
import './panel.css';
import './sections.css';
import { Denied, MfaStep, SignIn, signOutHere, useAuth, type Me } from './Auth';
import { Logo } from './Logo';
import { Toasts } from './ui';
import { Today } from './pages/Today';
import { Traffic } from './pages/Traffic';
import { Visitors } from './pages/Visitors';
import { People } from './pages/People';
import { Person } from './pages/Person';
import { Palette } from './Search';
import { go, href, SECTIONS, useRoute, type Section } from './nav';
import { Icon } from './icons';
import { Tabs } from './kit';
import { Avatar } from './people';
import { Product } from './pages/Product';
import { RevenuePage } from './pages/Revenue';
import { Emails } from './pages/Emails';
import { Health } from './pages/Health';
import { Settings } from './pages/Settings';

// Ingresos, Salud y Ajustes no dependen del periodo: hablan de hoy.
const NO_RANGE = new Set<Section>(['revenue', 'health', 'settings']);
const RANGES: [number, string][] = [[1, '1 día'], [7, '7 días'], [30, '30 días'], [90, '90 días']];

function Shell({ me }: { me: Me }) {
  const { s, id } = useRoute();
  const [days, setDays] = useState(() => Number(localStorage.getItem('euml.admin.days')) || 30);
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');
  const [find, setFind] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setFind(true); } };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  const pickDays = (d: number) => { setDays(d); localStorage.setItem('euml.admin.days', String(d)); };
  const theme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    localStorage.setItem('euml.admin.theme', next ? 'dark' : 'light');
  };
  return (
    <div className="shell">
      <nav className="rail" aria-label="Secciones">
        <div className="brand"><Logo /><span><b>e</b>UML</span></div>
        {SECTIONS.map(([k, label, icon]) => (
          <a key={k} href={href(k)} aria-current={s === k ? 'page' : undefined} onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); go(k); }}>
            <Icon name={icon} />{label}{k === 'health' && me.alertsOpen > 0 && <em aria-label={`${me.alertsOpen} por atender`}>{me.alertsOpen}</em>}
          </a>
        ))}
        <div className="foot">
          <Avatar seed={me.id} size={32} />
          <div><b title={me.email}>{me.email}</b>
            <span><button type="button" className="lk" onClick={theme}>{dark ? 'Tema claro' : 'Tema oscuro'}</button><button type="button" className="lk" onClick={() => void signOutHere()}>Salir</button></span></div>
        </div>
      </nav>
      <main className="main" key={`${s}/${id ?? ''}`}>
        <div className="v3 top">
          <button type="button" className="find" onClick={() => setFind(true)}><Icon name="search" />Buscar una persona, un correo o una sección<kbd>Ctrl K</kbd></button>
          {!NO_RANGE.has(s) && !id && <Tabs label="Periodo" value={days} options={RANGES} onChange={pickDays} />}
        </div>
        <div className="v3">
          {s === 'today' && <Today days={days} me={me.id} />}
          {s === 'traffic' && <Traffic days={days} />}
          {s === 'visitors' && <Visitors days={days} />}
          {s === 'product' && <Product days={days} />}
          {s === 'people' && (id ? <Person key={id} id={id} me={me.id} /> : <People days={days} />)}
          {s === 'revenue' && <RevenuePage me={me.id} />}
          {s === 'emails' && <Emails days={days} />}
          {s === 'health' && <Health />}
          {s === 'settings' && <Settings me={me} />}
        </div>
      </main>
      {find && <Palette onClose={() => setFind(false)} />}
      <Toasts />
    </div>
  );
}

function Root() {
  const { stage, recheck } = useAuth();
  if (stage.k === 'loading') return <div className="boot"><span className="spin" aria-label="Cargando" /></div>;
  if (stage.k === 'signin') return <SignIn />;
  if (stage.k === 'mfa') return <MfaStep totp={stage.totp} email={stage.email} done={() => void recheck()} />;
  if (stage.k === 'denied') return <Denied msg={stage.msg} />;
  return <Shell me={stage.me} />;
}

// Los errores de React (los que rompen la app y los que atrapa un límite de errores) van a Sentry.
createRoot(document.getElementById('root')!, {
  onUncaughtError: Sentry.reactErrorHandler(),
  onCaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler(),
}).render(<StrictMode><Root /></StrictMode>);
