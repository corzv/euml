// Correos: lo que manda la plataforma (y Supabase Auth por Resend) y en qué quedó cada uno, según los webhooks de Resend.
import { useState } from 'react';
import { date, fmt } from '../api';
import { Breakdown, RankList, Stat } from '../charts';
import { Icon } from '../icons';
import { Card, Empty, Grid, Head, Loading, Pager, Segmented, useLoad, usePaged, type PageProps } from '../ui';
import { EmailStatus } from '../visits';

interface EmailData {
  status: Record<string, number>;
  types: { type: string; n: number; delivered: number; failed: number }[];
}
interface EmailRow { id: string; at: string; to_email: string | null; sender: string | null; type: string | null; subject: string | null; status: string; last_event_at: string | null; events: { type: string; at: string }[] }

export const TYPE: Record<string, string> = {
  auth: 'Supabase Auth (confirmar, contraseña)', plan_active: 'Plan activado', payment_failed: 'Pago fallido', diagram_share: 'Diagrama compartido',
  team_invite: 'Invitación a equipo', admin_alert: 'Alertas del panel', mfa_email_signin: 'Código para entrar',
  mfa_email_enable: 'Código para activar el correo', mfa_email_confirm: 'Código para confirmar', mfa_email_on: 'Aviso: correo activado', mfa_email_off: 'Aviso: correo desactivado',
  plan_granted: 'Plan otorgado', account_suspended: 'Cuenta suspendida', account_restored: 'Cuenta reactivada',
};
const STATUS: Record<string, string> = { sent: 'Sin confirmar', delivered: 'Entregados', opened: 'Abiertos', clicked: 'Con clic', delivery_delayed: 'Demorados', bounced: 'Rebotaron', complained: 'Spam', failed: 'Fallaron' };

export function Emails({ days, setDays }: PageProps) {
  const { data, error } = useLoad<EmailData>('/admin/emails', { days }, 60_000);
  const [only, setOnly] = useState<'all' | 'problems'>('all');
  const list = usePaged<EmailRow>('emails', { days, problems: only === 'problems' }, 15, 60_000);
  const s = data?.status ?? {};
  const total = Object.values(s).reduce((a, b) => a + b, 0);
  const ok = (s.delivered ?? 0) + (s.opened ?? 0) + (s.clicked ?? 0);
  const bad = (s.bounced ?? 0) + (s.failed ?? 0) + (s.complained ?? 0);
  const pc = (n: number) => (total ? `${Math.round((n / total) * 100)}% de los enviados` : undefined);
  return (
    <>
      <Head title="Correos" text="El estado llega por el webhook de Resend (RESEND_WEBHOOK_SECRET)." days={days} setDays={setDays} />
      {!data ? <Loading error={error} /> : (
        <>
          <div className="kpis">
            <Stat icon={<Icon name="mail" />} label="Enviados" value={total} hint={`${fmt(data.types.length)} tipos de correo`} />
            <Stat icon={<Icon name="check" />} label="Entregados" value={ok} hint={pc(ok)} />
            <Stat icon={<Icon name="view" />} label="Abiertos" value={(s.opened ?? 0) + (s.clicked ?? 0)} hint={pc((s.opened ?? 0) + (s.clicked ?? 0))} />
            <Stat icon={<Icon name="x" />} label="Rebotes y fallas" value={bad} hint={s.complained ? `${s.complained} marcados como spam` : pc(bad) ?? 'Ninguno'} />
          </div>
          <Grid>
            <Card span={4} title="En qué quedaron" note={s.sent ? `${fmt(s.sent)} sin evento de Resend todavía.` : undefined}>
              <Breakdown rows={Object.entries(s).map(([k, v]) => ({ key: k, label: STATUS[k] ?? k, value: v }))} empty="Sin correos en este periodo." />
            </Card>
            <Card span={8} title="Por tipo">
              <RankList head={['Tipo', 'Enviados']} empty="Sin correos en este periodo." rows={data.types.map((t) => ({
                key: t.type, label: TYPE[t.type] ?? t.type, value: t.n, note: t.failed ? `${fmt(t.failed)} con problemas` : `${fmt(t.delivered)} entregados`,
              }))} />
            </Card>
            <Card span={12} title="Correos" flush actions={<Segmented size="sm" label="Mostrar" value={only} onChange={setOnly} options={[{ value: 'all', label: 'Todos' }, { value: 'problems', label: 'Con problemas' }]} />}
              foot={list.data && <Pager page={list.page} size={list.size} total={list.data.total} onPage={list.setPage} loading={list.loading} />}>
              {!list.data ? <Loading error={list.error} h={200} /> : !list.data.rows.length ? <Empty>{only === 'problems' ? 'Ningún correo con problemas.' : 'Sin correos en este periodo.'}</Empty> : (
                <div className="scroll-x"><table className="tbl">
                  <thead><tr><th>Cuándo</th><th>Para</th><th>Asunto</th><th>Tipo</th><th>Estado</th></tr></thead>
                  <tbody>{list.data.rows.map((r) => (
                    <tr key={r.id} title={r.events.map((e) => `${e.type} ${new Date(e.at).toLocaleString('es-MX')}`).join('\n')}>
                      <td className="nw dim">{date(r.at, true)}</td><td>{r.to_email}</td><td className="ellip">{r.subject}</td><td className="dim">{TYPE[r.type ?? 'auth'] ?? r.type}</td><td><EmailStatus s={r.status} /></td>
                    </tr>
                  ))}</tbody>
                </table></div>
              )}
            </Card>
          </Grid>
        </>
      )}
    </>
  );
}
