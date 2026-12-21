import { Bar, BarChart, CartesianGrid, Cell, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Localized, useI18n } from './i18n';

const formatCurrency = value => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function DashboardCropProfitChart({ data, loading }) {
  const { t } = useI18n();
  if (loading) return <Localized><p className="muted">Loading crop financials…</p></Localized>;
  if (data.length === 0) {
    return <Localized><p className="muted">No crop-linked income or expenses yet. Link finance entries to crops to see the chart.</p></Localized>;
  }

  return (
    <Localized><div className="profit-chart" style={{ height: Math.max(300, Math.min(720, data.length * 58)) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 28, bottom: 8, left: 8 }}>
          <CartesianGrid stroke="#e8eee6" strokeDasharray="3 3" horizontal={false}/>
          <XAxis type="number" tickFormatter={formatCurrency}/>
          <YAxis type="category" dataKey="label" width={190} tick={{ fontSize: 12 }}/>
          <Tooltip
            formatter={(value, name) => [formatCurrency(value), t(name)]}
            labelFormatter={(label, payload) => payload?.[0]?.payload?.farmer_name ? `${label} (${payload[0].payload.farmer_name})` : label}
          />
          <ReferenceLine x={0} stroke="#819084"/>
          <Legend/>
          <Bar dataKey="income" name={t('Income')} fill="#68a455" radius={[0, 4, 4, 0]}/>
          <Bar dataKey="expenses" name={t('Expenses')} fill="#d17b45" radius={[0, 4, 4, 0]}/>
          <Bar dataKey="profit" name={t('Profit / loss')} radius={[0, 4, 4, 0]}>
            {data.map(record => <Cell key={record.crop} fill={record.profit < 0 ? '#c45d4d' : '#68a455'}/>)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div></Localized>
  );
}
