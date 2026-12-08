// Correos: lo que manda la plataforma (y Supabase Auth por Resend) y en qué quedó cada uno, según los webhooks de Resend.
import { useState } from 'react';
import { date, fmt } from '../api';
import { BarList, Stat } from '../charts';
import { Card, Head, Loading, Segmented, useLoad, type PageProps } from '../ui';
import { EmailStatus } from './Users';

interface EmailData {
  status: Record<string, number>;
  types: { type: string; n: number; delivered: number; failed: number }[];
  recent: { id: string; at: string; to_email: string | null; sender: string | null; type: string | null; subject: string | null; status: string; last_event_at: string | null; events: { type: string; at: string }[] }[];
}
const TYPE: Record<string, string> = {
  auth: 'Supabase Auth (confirmar, contraseña)', plan_active: 'Plan activado', payment_failed: 'Pago fallido', diagram_share: 'Diagrama compartido',
  team_invite: 'Invitación a equipo', admin_alert: 'Alertas del panel', mfa_email_signin: 'Código para entrar',
  mfa_email_enable: 'Código para activar el correo', mfa_email_confirm: 'Código para confirmar', mfa_email_on: 'Aviso: correo activado', mfa_email_off: 'Aviso: correo desactivado',
};

export function Emails({ days, setDays }: PageProps) {
  const { data, error } = useLoad<EmailData>('/admin/emails', { days }, 60_000);
  const [only, setOnly] = useState<'all' | 'problems'>('all');
  const s = data?.status ?? {};
  const total = Object.values(s).reduce((a, b) => a + b, 0);
  const ok = (s.delivered ?? 0) + (s.opened ?? 0) + (s.clicked ?? 0);
  const bad = (s.bounced ?? 0) + (s.failed ?? 0) + (s.complained ?? 0);
  const rows = (data?.recent ?? []).filter((r) => only === 'all' || ['bounced', 'failed', 'complained', 'delivery_delayed'].includes(r.status));
  return (
    <>
      <Head title="Correos" text="El estado llega por el webhook de Resend (RESEND_WEBHOOK_SECRET)." days={days} setDays={setDays} />
      {!data ? <Loading error={error} /> : (
        <div className="grid">
          <div className="stats wide">
            <Stat label="Enviados" value={total} />
            <Stat label="Entregados" value={ok} hint={total ? `${Math.round((ok / total) * 100)}%` : undefined} />
            <Stat label="Abiertos" value={(s.opened ?? 0) + (s.clicked ?? 0)} />
            <Stat label="Rebotes y fallas" value={bad} invert hint={s.complained ? `${s.complained} marcados como spam` : undefined} />
            <Stat label="Sin confirmar entrega" value={s.sent ?? 0} hint="Sin evento de Resend todavía" />
          </div>
          <Card title="Por tipo">
            <BarList rows={data.types.map((t) => ({ label: TYPE[t.type] ?? t.type, value: t.n, note: t.failed ? `${t.failed} con problemas` : `${fmt(t.delivered)} entregados`, key: t.type }))} />
          </Card>
          <Card wide title="Últimos correos" actions={<Segmented label="Mostrar" value={only} onChange={setOnly} options={[{ value: 'all', label: 'Todos' }, { value: 'problems', label: 'Con problemas' }]} />}>
            <div className="scroll-x"><table className="tbl">
              <thead><tr><th>Cuándo</th><th>Para</th><th>Asunto</th><th>Tipo</th><th>Estado</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id} title={r.events.map((e) => `${e.type} ${new Date(e.at).toLocaleString('es-MX')}`).join('\n')}>
                  <td>{date(r.at, true)}</td><td>{r.to_email}</td><td>{r.subject}</td><td>{TYPE[r.type ?? 'auth'] ?? r.type}</td><td><EmailStatus s={r.status} /></td>
                </tr>
              ))}</tbody>
            </table></div>
            {!rows.length && <p className="empty">Nada que mostrar.</p>}
          </Card>
        </div>
      )}
    </>
  );
}
