// Resumen: lo más importante de un vistazo. Cifras con su curva y su cambio contra el periodo anterior, la curva de
// visitantes, quién está ahora (con cara), el embudo de la landing a un pago por escalones, dónde están en el mapa,
// qué páginas pesan más (mosaico), de dónde llegan, con qué equipo y cómo van los planes.
import { dur, fmt } from '../api';
import { Columns, Breakdown, Mosaic, RankList, Stat, StepFunnel, TimeChart } from '../charts';
import { Icon } from '../icons';
import { WorldMap, type CountryRow, type Point } from '../WorldMap';
import { Card, Empty, Grid, Head, Loading, periodText, useLoad, type PageProps } from '../ui';
import { DEVICE, openVisitor, place, Who, type VisitorRow } from './Visitors';
import { ago } from '../api';

interface Overview {
  kpis: Record<string, number>;
  series: { d: string; web: number; web_prev: number; app: number; pv: number; sessions: number; signups: number; diagrams: number }[];
  funnel: { web: number; app: number; signup: number; diagram: number; paid: number };
  top_pages: { path: string; pv: number; visitors: number }[];
  top_sources: { source: string; visitors: number }[];
}
interface TrafficLite { countries: CountryRow[]; points: Point[]; devices: { k: string; visitors: number }[]; returning: { new: number; returning: number } }

export function Overview({ days, setDays, go }: PageProps) {
  const { data, error } = useLoad<Overview>('/admin/overview', { days }, 60_000);
  const traffic = useLoad<TrafficLite>('/admin/traffic', { days, site: null }, 60_000);
  const people = useLoad<{ total: number; live: number; rows: VisitorRow[] }>('/admin/list', { kind: 'visitors', days, limit: 7, offset: 0 }, 30_000);
  const k = data?.kpis;
  const s = data?.series ?? [];
  const col = (key: keyof Overview['series'][number]) => s.map((x) => Number(x[key]) || 0);
  const t = traffic.data;
  return (
    <>
      <Head title="Resumen" text={`Comparado con el periodo anterior del mismo largo. Sin bots ni tus propias visitas.`} days={days} setDays={setDays} />
      {!data || !k ? <Loading error={error} /> : (
        <>
          {k.alerts_open! > 0 && (
            <div className="alert-banner">
              <Icon name="pulse" /><span><b>{fmt(k.alerts_open)} {k.alerts_open === 1 ? 'alerta' : 'alertas'} sin revisar.</b> Picos de peticiones, errores del servidor o correos que rebotaron.</span>
              <button type="button" className="btn ghost sm" onClick={() => go('alerts' as never)}>Revisar</button>
            </div>
          )}
          <div className="kpis">
            <Stat icon={<Icon name="users" />} label="Visitantes de la landing" value={k.visitors!} prev={k.visitors_prev} spark={col('web')} sparkPrev={col('web_prev')}
              hint={<><span className="live-dot" /> {fmt(k.live)} ahora mismo</>} />
            <Stat icon={<Icon name="pages" />} label="Páginas vistas" value={k.pageviews!} prev={k.pageviews_prev} spark={col('pv')} hint={`${fmt(k.sessions)} sesiones`} />
            <Stat icon={<Icon name="user" />} label="Cuentas nuevas" value={k.signups!} prev={k.signups_prev} spark={col('signups')} hint={`${fmt(k.users)} cuentas en total`} />
            <Stat icon={<Icon name="diagram" />} label="Diagramas nuevos" value={k.diagrams_new!} prev={k.diagrams_new_prev} spark={col('diagrams')} hint={`${fmt(k.diagrams)} en la nube`} />
          </div>
          <div className="kpis strip">
            <Stat label="Tiempo por sesión" value={k.avg_session_ms!} prev={k.avg_session_ms_prev} format={dur} />
            <Stat label="Rebote" value={k.bounce!} prev={k.bounce_prev} format={(n) => `${n}%`} invert hint="Sesiones de una sola página" />
            <Stat label="Activos en el editor hoy" value={k.dau!} hint={`${fmt(k.wau)} en 7 días, ${fmt(k.mau)} en 30`} />
            <Stat label="Ingreso mensual" value={k.mrr_usd!} format={(n) => `$${fmt(n)}`} hint={`USD, ${fmt(k.pro)} Pro y ${fmt(k.team)} Team`} />
          </div>

          <Grid>
            <Card span={8} title="Visitantes por día" note="Personas distintas; una cuenta en varios dispositivos cuenta una vez.">
              <TimeChart height={318} data={s} series={[{ key: 'web', label: 'Landing' }, { key: 'app', label: 'Editor', tone: 2 }, { key: 'web_prev', label: 'Landing, periodo anterior', dashed: true, tone: 2 }]} />
            </Card>
            <Card span={4} title={<>Quién llegó{people.data?.live ? <span className="chip"><span className="live-dot" /> {people.data.live} ahora</span> : null}</>}
              actions={<button type="button" className="link" onClick={() => go('visitors' as never)}>Ver todos</button>}>
              {!people.data ? <Loading error={people.error} h={200} /> : !people.data.rows.length ? <Empty>Nadie en {periodText(days)}.</Empty> : (
                <ul className="feed">
                  {people.data.rows.map((r) => (
                    <li key={r.who} style={{ cursor: 'pointer' }} onClick={() => openVisitor(r.id)}>
                      <Who id={r.id} seed={r.user_id} name={r.name} email={r.email} live={r.live} sub={<>{place(r.city, r.country)}, {(DEVICE[r.device ?? ''] ?? 'equipo').toLowerCase()}</>} />
                      <small>{r.live ? 'Ahora' : ago(r.last_at)}</small>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card span={8} title="De la landing a un pago" note="Visitantes que llegaron por euml.dev en el periodo y lo que hicieron después.">
              <StepFunnel steps={[
                { label: 'Visitaron la landing', value: data.funnel.web },
                { label: 'Abrieron el editor', value: data.funnel.app },
                { label: 'Crearon cuenta', value: data.funnel.signup },
                { label: 'Hicieron un diagrama', value: data.funnel.diagram },
                { label: 'Pagaron', value: data.funnel.paid },
              ]} />
            </Card>
            <Card span={4} title="Con qué entran">
              {!t ? <Loading error={traffic.error} h={180} /> : <Breakdown rows={t.devices.map((d) => ({ key: d.k, label: DEVICE[d.k] ?? d.k, value: d.visitors }))} />}
              {t && (t.returning.new + t.returning.returning > 0) && (
                <div className="facts" style={{ marginTop: 'auto', paddingTop: 14, borderTop: '1px dashed var(--line)', gridTemplateColumns: '1fr 1fr' }}>
                  <span><small>Primera vez</small><b className="num">{fmt(t.returning.new)}</b></span>
                  <span><small>Ya habían venido</small><b className="num">{fmt(t.returning.returning)}</b></span>
                </div>
              )}
            </Card>

            <Card span={7} title="Dónde están" flush actions={<button type="button" className="link" onClick={() => go('traffic' as never)}>Ver tráfico</button>}>
              {!t ? <Loading error={traffic.error} h={300} /> : <WorldMap height={300} points={t.points} countries={t.countries} />}
            </Card>
            <Card span={5} title="Países">
              {!t ? <Loading error={traffic.error} h={200} /> : (
                <Columns height={220} rows={t.countries.slice(0, 8).map((c) => ({ key: c.country, label: c.country === '??' ? '?' : c.country, value: c.visitors, title: c.country }))} unit="visitantes" />
              )}
            </Card>

            <Card span={6} title="Páginas más vistas" note="El tamaño es el número de visitantes.">
              <Mosaic height={250} rows={data.top_pages.map((p) => ({ key: p.path, label: <code>{p.path}</code>, value: p.visitors, title: p.path }))} />
            </Card>
            <Card span={3} title="De dónde llegan">
              <RankList max={7} rows={data.top_sources.map((x) => ({ key: x.source, label: x.source === 'directo' ? 'Directo o sin dato' : x.source, value: x.visitors }))} />
            </Card>
            <Card span={3} title="Planes" note={`${fmt(k.users)} cuentas`}>
              <Breakdown rows={[
                { key: 'pro', label: 'Pro', value: k.pro! },
                { key: 'team', label: 'Team', value: k.team! },
                { key: 'free', label: 'Free', value: Math.max(0, k.users! - k.pro! - k.team!) },
              ]} unit="cuentas" empty="Sin cuentas todavía." />
            </Card>
          </Grid>
        </>
      )}
    </>
  );
}
