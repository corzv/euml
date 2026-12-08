// Resumen: lo más importante de un vistazo (visitantes, cuentas, uso, ingresos y alertas) y el embudo de la landing
// a un pago.
import { dur, fmt } from '../api';
import { BarList, Funnel, Stat, TimeChart } from '../charts';
import { Card, Head, Loading, useLoad, type PageProps } from '../ui';

interface Overview {
  kpis: Record<string, number>;
  series: { d: string; web: number; app: number; signups: number; diagrams: number }[];
  funnel: { web: number; app: number; signup: number; diagram: number; paid: number };
  top_pages: { path: string; pv: number; visitors: number }[];
  top_sources: { source: string; visitors: number }[];
}

export function Overview({ days, setDays, go }: PageProps) {
  const { data, error } = useLoad<Overview>('/admin/overview', { days }, 60_000);
  const k = data?.kpis;
  return (
    <>
      <Head title="Resumen" text="Comparado con el periodo anterior del mismo largo. Sin bots ni tus propias visitas." days={days} setDays={setDays} />
      {!data || !k ? <Loading error={error} /> : (
        <div className="grid">
          <div className="stats wide">
            <Stat label="Visitantes de la landing" value={k.visitors!} prev={k.visitors_prev} hint={`${fmt(k.live)} ahora mismo`} />
            <Stat label="Páginas vistas" value={k.pageviews!} prev={k.pageviews_prev} />
            <Stat label="Tiempo por sesión" value={k.avg_session_ms!} prev={k.avg_session_ms_prev} format={dur} />
            <Stat label="Rebote" value={k.bounce!} prev={k.bounce_prev} format={(n) => `${n}%`} invert hint="Sesiones de una sola página" />
            <Stat label="Cuentas nuevas" value={k.signups!} prev={k.signups_prev} hint={`${fmt(k.users)} en total`} />
            <Stat label="Activos en el editor" value={k.dau!} hint={`${fmt(k.wau)} en 7 días, ${fmt(k.mau)} en 30`} />
            <Stat label="Diagramas en la nube" value={k.diagrams!} hint={`${fmt(k.diagrams_new)} nuevos en el periodo`} />
            <Stat label="Ingreso mensual" value={k.mrr_usd!} format={(n) => `$${fmt(n)} USD`} hint={`${fmt(k.pro)} Pro, ${fmt(k.team)} Team, ${fmt(k.granted)} otorgados`} />
          </div>

          <Card title="Visitantes por día" note="Personas distintas en la landing y en el editor (una cuenta en varios dispositivos cuenta una vez)." wide>
            <TimeChart data={data.series} series={[{ key: 'web', label: 'Landing' }, { key: 'app', label: 'Editor', dashed: true, tone: 2 }]} />
          </Card>

          <Card title="De la landing a un pago" note="Visitantes que llegaron por euml.dev en el periodo y lo que hicieron después.">
            <Funnel steps={[
              { label: 'Visitaron la landing', value: data.funnel.web },
              { label: 'Abrieron el editor', value: data.funnel.app },
              { label: 'Crearon cuenta', value: data.funnel.signup },
              { label: 'Hicieron un diagrama', value: data.funnel.diagram },
              { label: 'Pagaron', value: data.funnel.paid },
            ]} />
          </Card>

          <Card title="Cuentas y diagramas nuevos">
            <TimeChart height={170} data={data.series} series={[{ key: 'signups', label: 'Cuentas' }, { key: 'diagrams', label: 'Diagramas', dashed: true, tone: 2 }]} />
          </Card>

          <Card title="Páginas más vistas" actions={<button type="button" className="link" onClick={() => go('traffic' as never)}>Ver tráfico</button>}>
            <BarList extra="Visitantes" rows={data.top_pages.map((p) => ({ label: <code>{p.path}</code>, value: p.visitors, note: `${fmt(p.pv)} vistas`, key: p.path }))} />
          </Card>
          <Card title="De dónde llegan">
            <BarList extra="Visitantes" rows={data.top_sources.map((s) => ({ label: s.source === 'directo' ? 'Directo o sin dato' : s.source, value: s.visitors, key: s.source }))} />
          </Card>

          {k.alerts_open! > 0 && (
            <Card title={`${fmt(k.alerts_open)} alertas sin revisar`} className="alert-card" actions={<button type="button" className="btn ghost sm" onClick={() => go('alerts' as never)}>Revisar</button>}>
              <p className="muted">Picos de peticiones, errores del servidor o correos que rebotaron.</p>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
