// Compartir un diagrama de la nube: un link para ver (sin cuenta) y otro para editar el original (con cuenta).
import { useEffect, useState } from 'react';
import type { EumlDocument } from '@euml/core';
import { Ic, type IconName } from '../icons';
import { flushSync } from '../hub/workspace';
import { shareUrl, type ShareAccess } from '../share';
import { Dialog } from './CloudUI';
import { messageOf } from './errors';
import { api } from './session';
import { t } from '../i18n';

type Links = Record<ShareAccess, string | null>;

const ROWS: { access: ShareAccess; icon: IconName; label: () => string; hint: () => string }[] = [
  { access: 'view', icon: 'eye', label: () => t('Solo ver'), hint: () => t('Cualquiera con el link lo ve, sin cuenta. Siempre muestra la última versión.') },
  { access: 'edit', icon: 'edit', label: () => t('Puede editar'), hint: () => t('Quien lo abra con su cuenta edita este mismo diagrama. Sin cuenta, lo ve y se le pide entrar.') },
];

export function ShareDialog({ diagramId, doc, onClose }: { diagramId: string; doc: EumlDocument; onClose: () => void }) {
  const [links, setLinks] = useState<Links | null>(null);
  const [busy, setBusy] = useState<ShareAccess | null>(null);
  const [copied, setCopied] = useState<ShareAccess | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    let live = true;
    // El diagrama tiene que estar en la nube antes de pedir sus links (uno recién creado todavía va en la cola).
    void flushSync()
      .then(() => api<Links>('/share/links', { diagramId }))
      .then((l) => { if (live) setLinks(l); })
      .catch((e) => live && setErr(messageOf(e)));
    return () => { live = false; };
  }, [diagramId]);

  const copy = async (access: ShareAccess) => {
    setBusy(access); setErr('');
    try {
      const id = links?.[access] ?? (await api<{ id: string }>('/share/create', { diagramId, access })).id;
      setLinks((l) => ({ ...(l ?? { view: null, edit: null }), [access]: id }));
      await navigator.clipboard.writeText(shareUrl(id));
      setCopied(access);
      setTimeout(() => setCopied((c) => (c === access ? null : c)), 1800);
    } catch (e) {
      setErr(messageOf(e));
    } finally { setBusy(null); }
  };

  const revoke = async (access: ShareAccess) => {
    setBusy(access); setErr('');
    try {
      await api('/share/revoke', { diagramId, access });
      setLinks((l) => (l ? { ...l, [access]: null } : l));
    } catch (e) { setErr(messageOf(e)); } finally { setBusy(null); }
  };

  return (
    <Dialog onClose={onClose} label={t('Compartir')}>
      <span className="kick">{t('Compartir')}</span>
      <h2>{doc.title || t('Sin título')}</h2>
      <p>{t('Elige qué puede hacer quien abra el link. Al pegarlo en WhatsApp, Slack o X se ve con su nombre.')}</p>
      <div className="cshare">
        {ROWS.map((r) => {
          const id = links?.[r.access];
          return (
            <div key={r.access} className="cshare-row">
              <span className="cshare-ic"><Ic k={r.icon} /></span>
              <div className="cshare-txt">
                <b>{r.label()}</b>
                <small>{r.hint()}</small>
                {id && (
                  <span className="cshare-url">
                    <code>{shareUrl(id).replace(/^https?:\/\//, '')}</code>
                    <button type="button" className="clink" disabled={busy === r.access} onClick={() => revoke(r.access)}>{t('Desactivar')}</button>
                  </span>
                )}
              </div>
              <button type="button" className={id ? 'cbtn sm' : 'cbtn sm ghost'} disabled={!links || busy === r.access} onClick={() => copy(r.access)}>
                <Ic k={copied === r.access ? 'check' : 'link'} />{copied === r.access ? t('Copiado') : id ? t('Copiar link') : t('Crear link')}
              </button>
            </div>
          );
        })}
      </div>
      {!links && !err && <small style={{ color: 'var(--ink-3)' }}>{t('Un momento…')}</small>}
      {err && <div className="cmsg err" role="alert">{err}</div>}
      <small style={{ color: 'var(--ink-3)' }}>{t('Desactivar un link lo apaga para siempre; si vuelves a crearlo, sale uno nuevo.')}</small>
    </Dialog>
  );
}
