import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Localized, useI18n } from './i18n';

const STATUS_COLORS = {
  planned: '#d8b45b',
  growing: '#68a455',
  harvested: '#5280a8',
};

function ChartPanel({ title, description, children, emptyMessage, hasData, loading }) {
  return (
    <Localized><section className="panel analytics-panel">
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {loading ? <p className="muted">Loading analytics…</p> : hasData ? children : <p className="muted">{emptyMessage}</p>}
    </section></Localized>
  );
}

export default function DashboardAnalyticsCharts({
  landAreaByPlot,
  cropStatus,
  recentWeather,
  loading,
}) {
  const { t } = useI18n();
  const weatherData = [...recentWeather].reverse().map(record => ({
    ...record,
    date: record.recorded_on.slice(5),
  }));
  const latestWeather = recentWeather[0];

  return (
    <section className="analytics-section">
      <div className="analytics-heading">
        <h2>{t('Farm performance analytics')}</h2>
        <p>{t('Compare land use, crop progress, financial performance and local weather.')}</p>
      </div>
      <div className="analytics-grid">
        <ChartPanel
          title="Land area by plot"
          description="Registered land area in acres."
          emptyMessage="No land records to compare yet."
          hasData={landAreaByPlot.length > 0}
          loading={loading}
        >
          <div className="analytics-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={landAreaByPlot} margin={{ top: 8, right: 12, bottom: 28, left: 0 }}>
                <CartesianGrid stroke="#e8eee6" strokeDasharray="3 3" vertical={false}/>
                <XAxis dataKey="land" angle={-25} textAnchor="end" interval={0} height={54} tick={{ fontSize: 10 }}/>
                <YAxis unit=" ac" tick={{ fontSize: 10 }}/>
                <Tooltip formatter={value => [`${value} ${t('acres')}`, t('Land area')]}/>
                <Bar dataKey="area_acres" name={t('Land area')} fill="#68a455" radius={[4, 4, 0, 0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>

        <ChartPanel
          title="Crop progress"
          description="Registered crops by their current status."
          emptyMessage="No crop records to analyze yet."
          hasData={cropStatus.length > 0}
          loading={loading}
        >
          <div className="analytics-chart">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={cropStatus}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="48%"
                  outerRadius={78}
                  label={({ name }) => t(name.charAt(0).toUpperCase() + name.slice(1))}
                >
                  {cropStatus.map(entry => <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || '#819084'}/>)}
                </Pie>
                <Tooltip formatter={(value, name) => [value, t(name.charAt(0).toUpperCase() + name.slice(1))]}/>
                <Legend formatter={name => t(name.charAt(0).toUpperCase() + name.slice(1))}/>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>

        <ChartPanel
          title="Recent local weather"
          description="Latest available observations for your area."
          emptyMessage="No relevant weather observations yet."
          hasData={weatherData.length > 0}
          loading={loading}
        >
          <div className="analytics-chart analytics-weather-chart">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={weatherData} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
                <CartesianGrid stroke="#e8eee6" strokeDasharray="3 3" vertical={false}/>
                <XAxis dataKey="date" tick={{ fontSize: 10 }}/>
                <YAxis yAxisId="temperature" unit="°C" tick={{ fontSize: 10 }}/>
                <YAxis yAxisId="rainfall" orientation="right" unit=" mm" tick={{ fontSize: 10 }}/>
                <Tooltip formatter={(value, name) => [value, t(name)]}/>
                <Legend/>
                <Bar yAxisId="rainfall" dataKey="rainfall_mm" name={t('Rainfall (mm)')} fill="#75a9c5" radius={[4, 4, 0, 0]}/>
                <Line yAxisId="temperature" type="monotone" dataKey="temperature_c" name={t('Temperature (°C)')} stroke="#d17b45" strokeWidth={2} dot={{ r: 3 }}/>
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          {latestWeather && (
            <p className="weather-latest">
              {latestWeather.location} · {latestWeather.humidity_percent}% {t('Humidity')}
            </p>
          )}
        </ChartPanel>
      </div>
    </section>
  );
}
