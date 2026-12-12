// Sentry va primero, para capturar también lo que falle al cargar.
import { Sentry } from './sentry';
import { Fragment, StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@euml/tokens/fonts.css';
import '@euml/tokens/tokens.css';
import './admin.css';
import { Denied, MfaStep, SignIn, signOutHere, useAuth, type Me } from './Auth';
import { Logo } from './Logo';
import { Toasts } from './ui';
import { Overview } from './pages/Overview';
import { Traffic } from './pages/Traffic';
import { Visitors, VisitorDrawer } from './pages/Visitors';
import { Avatar } from './people';
import { EditorUsage } from './pages/EditorUsage';
import { Users } from './pages/Users';
import { ApiPage } from './pages/Api';
import { Emails } from './pages/Emails';
import { Alerts } from './pages/Alerts';
import { Settings } from './pages/Settings';

// Secciones del panel (?s=…, en inglés como las demás rutas de eUML).
const SECTIONS = [
  ['overview', 'Resumen', 'M3 13h4v8H3zM10 8h4v13h-4zM17 3h4v18h-4z'],
  ['traffic', 'Tráfico', 'M12 2a10 10 0 100 20 10 10 0 000-20zM2 12h20M12 2c3 3 3 17 0 20M12 2c-3 3-3 17 0 20'],
  ['visitors', 'Visitantes', 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6'],
  ['editor', 'Editor', 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM16.5 13.5a3 3 0 110 6 3 3 0 010-6z'],
  ['users', 'Cuentas', 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 100-6M22 21c0-3-2-5-5-5.5'],
  ['api', 'API y MCP', 'M8 6l-6 6 6 6M16 6l6 6-6 6M14 4l-4 16'],
  ['emails', 'Correos', 'M3 5h18v14H3zM3 6l9 7 9-7'],
  ['alerts', 'Alertas', 'M12 3l10 18H2zM12 10v5M12 18v.5'],
  ['settings', 'Configuración', 'M12 9a3 3 0 100 6 3 3 0 000-6zM19 12l2-1-1-3-2 .2-1.5-1.5L17 5l-3-1-1 2h-2l-1-2-3 1 .5 2.7L6 9.2 4 9l-1 3 2 1v2l-2 1 1 3 2-.2 1.5 1.5L7 21l3 1 1-2h2l1 2 3-1-.5-2.7 1.5-1.5 2 .2 1-3-2-1z'],
] as const;
type Section = (typeof SECTIONS)[number][0];
// Títulos de grupo en el riel, antes de la sección que abre cada grupo.
const GROUPS: Partial<Record<Section, string>> = { overview: 'Analítica', users: 'Plataforma', alerts: 'Operación' };

const current = (): Section => {
  const s = new URLSearchParams(location.search).get('s');
  return (SECTIONS.find(([k]) => k === s)?.[0] ?? 'overview') as Section;
};

function Shell({ me }: { me: Me }) {
  const [s, setS] = useState<Section>(current);
  const [days, setDays] = useState(() => Number(localStorage.getItem('euml.admin.days')) || 30);
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');
  // Ficha de un visitante: se abre desde cualquier lista (openVisitor) o con ?v= en la URL.
  const [visitor, setVisitor] = useState<string | null>(() => new URLSearchParams(location.search).get('v'));
  useEffect(() => {
    const open = (e: Event) => setVisitor((e as CustomEvent<string>).detail);
    addEventListener('euml:visitor', open);
    return () => removeEventListener('euml:visitor', open);
  }, []);
  useEffect(() => {
    const pop = () => setS(current());
    addEventListener('popstate', pop);
    return () => removeEventListener('popstate', pop);
  }, []);
  const go = (k: Section) => { setS(k); history.pushState(null, '', k === 'overview' ? '/' : `/?s=${k}`); scrollTo(0, 0); };
  const pickDays = (d: number) => { setDays(d); localStorage.setItem('euml.admin.days', String(d)); };
  const theme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    localStorage.setItem('euml.admin.theme', next ? 'dark' : 'light');
  };
  const page = { days, setDays: pickDays, go };
  return (
    <div className="shell">
      <nav className="rail" aria-label="Secciones">
        <div className="brand"><Logo /><span><b>e</b>UML</span><em>Admin</em></div>
        {SECTIONS.map(([k, label, d]) => (<Fragment key={k}>
          {GROUPS[k] && <span className="rail-g">{GROUPS[k]}</span>}
          <a key={k} href={k === 'overview' ? '/' : `/?s=${k}`} aria-current={s === k ? 'page' : undefined}
            onClick={(e) => { e.preventDefault(); go(k); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
            <span>{label}</span>
            {k === 'alerts' && me.alertsOpen > 0 && <i className="badge">{me.alertsOpen}</i>}
          </a>
        </Fragment>))}
        <div className="rail-foot">
          <Avatar seed={me.id} size={32} />
          <div>
            <b title={me.email}>{me.email}</b>
            <span>
              <button type="button" className="link" onClick={theme}>{dark ? 'Tema claro' : 'Tema oscuro'}</button>
              <button type="button" className="link" onClick={() => void signOutHere()}>Salir</button>
            </span>
          </div>
        </div>
      </nav>
      <main className="main">
        {s === 'overview' && <Overview {...page} />}
        {s === 'traffic' && <Traffic {...page} />}
        {s === 'visitors' && <Visitors {...page} />}
        {s === 'editor' && <EditorUsage {...page} />}
        {s === 'users' && <Users {...page} me={me} />}
        {s === 'api' && <ApiPage {...page} />}
        {s === 'emails' && <Emails {...page} />}
        {s === 'alerts' && <Alerts />}
        {s === 'settings' && <Settings me={me} />}
      </main>
      {visitor && <VisitorDrawer key={visitor} id={visitor} onClose={() => setVisitor(null)} />}
      <Toasts />
    </div>
  );
}

function Root() {
  const { stage, recheck } = useAuth();
  if (stage.k === 'loading') return <div className="boot"><span className="spin" /></div>;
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
