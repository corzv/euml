// app.euml.dev/oauth/consent: la página de aprobar del servidor OAuth 2.1 de Supabase Auth. Cuando Claude (u otro
// cliente MCP) pide acceso, Supabase manda aquí con ?authorization_id=...; sin sesión primero se entra (main.tsx), con
// el segundo paso si la cuenta lo tiene (CloudLayer), y después se aprueba o se rechaza. Supabase devuelve la URL de
// vuelta al cliente, con el código o con el error.
import { useEffect, useState } from 'react';
import type { OAuthAuthorizationDetails } from '@supabase/supabase-js';
import { Ic } from '../icons';
import { supabase } from './client';
import { CloudLayer, Dialog } from './CloudUI';
import { useSession } from './session';
import { t } from '../i18n';

export const isConsentPage = () => location.pathname.replace(/\/+$/, '') === '/oauth/consent';

export function OAuthConsent() {
  const s = useSession();
  const id = new URLSearchParams(location.search).get('authorization_id');
  const [details, setDetails] = useState<OAuthAuthorizationDetails | null>(null);
  const [err, setErr] = useState(id ? '' : t('Falta la solicitud de acceso. Vuelve a conectar desde Claude.'));
  const [busy, setBusy] = useState<'approve' | 'deny' | null>(null);
  useEffect(() => { document.title = t('Autorizar acceso | eUML'); }, []);

  useEffect(() => {
    if (!id || !s.user || s.needsMfa) return;
    let live = true;
    void supabase!.auth.oauth.getAuthorizationDetails(id).then(({ data, error }) => {
      if (!live) return;
      if (error || !data) { setErr(t('Esta solicitud ya no es válida o venció. Vuelve a conectar desde Claude.')); return; }
      // Ya se había aprobado antes: Supabase da directo la vuelta al cliente.
      if (!('authorization_id' in data)) { location.href = data.redirect_url; return; }
      setDetails(data);
    });
    return () => { live = false; };
  }, [id, s.user, s.needsMfa]);

  const decide = async (approve: boolean) => {
    if (!id) return;
    setBusy(approve ? 'approve' : 'deny'); setErr('');
    const { data, error } = approve ? await supabase!.auth.oauth.approveAuthorization(id) : await supabase!.auth.oauth.denyAuthorization(id);
    if (error || !data) { setErr(t('No se pudo completar. Vuelve a conectar desde Claude.')); setBusy(null); return; }
    location.href = data.redirect_url;
  };

  const switchAccount = async () => { await supabase!.auth.signOut({ scope: 'local' }); location.reload(); };
  const app = details?.client.name || t('Una aplicación');

  return (
    <>
      <Dialog gate onClose={() => {}} label={t('Autorizar acceso')}>
        <span className="kick">{t('Autorizar acceso')}</span>
        <h2>{details ? t('{0} quiere usar tu cuenta de eUML', app) : t('Conectar con eUML')}</h2>
        {details ? <>
          <p>{t('Si lo permites, {0} podrá trabajar en tus diagramas desde el chat:', app)}</p>
          <ul className="cgrant">
            <li><Ic k="eye" />{t('Ver tus espacios y tus diagramas.')}</li>
            <li><Ic k="plus" />{t('Crear diagramas nuevos en tus espacios.')}</li>
            <li><Ic k="edit" />{t('Editar los diagramas que puedes editar.')}</li>
          </ul>
          <small className="cgrant-who">
            {t('Entraste como {0}.', details.user.email || s.user?.email || '')} <button type="button" className="clink" onClick={switchAccount}>{t('Usar otra cuenta')}</button>
          </small>
          {details.client.uri && <small className="cgrant-who">{t('Vuelve a {0}', details.redirect_uri.replace(/^https?:\/\//, '').split('/')[0] ?? '')}</small>}
        </> : !err && <p>{t('Un momento…')}</p>}
        {err && <div className="cmsg err" role="alert">{err}</div>}
        {details && (
          <div className="crow end cconfirm">
            <button type="button" className="cbtn ghost" disabled={!!busy} onClick={() => decide(false)}>{t('Cancelar')}</button>
            <button type="button" className="cbtn" disabled={!!busy} onClick={() => decide(true)}>{busy === 'approve' ? t('Conectando…') : t('Permitir')}</button>
          </div>
        )}
      </Dialog>
      <CloudLayer />
    </>
  );
}
