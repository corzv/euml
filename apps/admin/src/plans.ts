// El plan de una persona, ya resuelto por la base (private.user_plans): lo paga, se lo otorgaron o se lo da su equipo.
import { date } from './api';

export interface Plan {
  workspace_id: string; workspace: string; kind: 'personal' | 'team'; plan: 'pro' | 'team'; seats: number; members: number;
  source: 'billing' | 'grant' | 'team';
  status: string | null; period_end: string | null; cancels: boolean; amount_usd: number;
  grant_id: string | null; granted_at: string | null; until: string | null; note: string | null;
  payer: { id: string; email: string; name: string | null } | null;
}

export const planName = (p: Pick<Plan, 'plan'>) => (p.plan === 'team' ? 'Team' : 'Pro');
export const isLate = (p: Plan) => p.source === 'billing' && ['past_due', 'unpaid', 'incomplete'].includes(p.status ?? '');
export const payerName = (p: Plan) => p.payer?.name || p.payer?.email.split('@')[0] || 'otra persona';
export const daysLeft = (iso: string) => Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / 86400_000));

/** Texto corto para la pastilla y tono. */
export function planTag(plans: Plan[], known: boolean): { text: string; tone: '' | 'ok' | 'crit' | 'mut'; title?: string } {
  const p = plans[0];
  if (!p) return { text: known ? 'Free' : 'Sin cuenta', tone: 'mut' };
  if (p.source === 'team') return { text: `Team por ${p.workspace}`, tone: '', title: `Paga ${payerName(p)}` };
  if (p.source === 'grant') return { text: `${planName(p)} otorgado`, tone: 'ok', title: p.until ? `Hasta el ${date(p.until)}` : 'Sin fecha de fin' };
  const all = [...new Set(plans.filter((x) => x.source === 'billing').map(planName))].join(' y ');
  return isLate(p) ? { text: `${all}, pago fallido`, tone: 'crit' } : { text: all, tone: '' };
}
