import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const formatCurrency = value => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function DashboardCropProfitChart({ data, loading }) {
  if (loading) return <p className="muted">Loading crop financials…</p>;
  if (data.length === 0) {
    return <p className="muted">No crop-linked income or expenses yet. Link finance entries to crops to see the chart.</p>;
  }

  return (
    <div className="profit-chart" style={{ height: Math.max(280, Math.min(640, data.length * 48)) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 28, bottom: 8, left: 8 }}>
          <CartesianGrid stroke="#e8eee6" strokeDasharray="3 3" horizontal={false}/>
          <XAxis type="number" tickFormatter={formatCurrency}/>
          <YAxis type="category" dataKey="label" width={190} tick={{ fontSize: 12 }}/>
          <Tooltip
            formatter={value => [formatCurrency(value), 'Profit / loss']}
            labelFormatter={(label, payload) => payload?.[0]?.payload?.farmer_name ? `${label} (${payload[0].payload.farmer_name})` : label}
          />
          <ReferenceLine x={0} stroke="#819084"/>
          <Bar dataKey="profit" name="Profit / loss" radius={[0, 4, 4, 0]}>
            {data.map(record => <Cell key={record.crop} fill={record.profit < 0 ? '#c45d4d' : '#68a455'}/>)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
