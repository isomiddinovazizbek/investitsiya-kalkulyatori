import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CalculationResult } from '../calculations';
import { formatCompact, formatMoney } from '../format';

export interface ChartScenario {
  id: string;
  name: string;
  color: string;
  result: CalculationResult;
}

interface ChartTooltipProps {
  active?: boolean;
  label?: string | number;
  scenarios: ChartScenario[];
}

function ChartTooltip({ active, label, scenarios }: ChartTooltipProps) {
  const month = Number(label);
  if (!active || !Number.isInteger(month)) return null;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">{month}-oy</div>
      {scenarios.map((scenario) => {
        const point = scenario.result.points[month];
        if (!point) return null;
        return (
          <div className="chart-tooltip-row" key={scenario.id}>
            <span className="chart-tooltip-name">
              <span className="legend-dot" style={{ backgroundColor: scenario.color }} />
              {scenario.name}
            </span>
            <span className="chart-tooltip-value">
              Balans: <strong>{formatMoney(point.balance)}</strong>
            </span>
            <span className="chart-tooltip-value">
              Jami kiritilgan: <strong>{formatMoney(point.contributed)}</strong>
            </span>
          </div>
        );
      })}
    </div>
  );
}

interface GrowthChartProps {
  scenarios: ChartScenario[];
  height?: number;
}

export function GrowthChart({ scenarios, height = 296 }: GrowthChartProps) {
  const maxMonths = Math.max(...scenarios.map((scenario) => scenario.result.months));

  const data: Record<string, number | null>[] = [];
  for (let month = 0; month <= maxMonths; month += 1) {
    const row: Record<string, number | null> = { month };
    for (const scenario of scenarios) {
      const point = scenario.result.points[month];
      row[`${scenario.id}Balance`] = point ? point.balance : null;
      row[`${scenario.id}Contributed`] = point ? point.contributed : null;
    }
    data.push(row);
  }

  return (
    <>
      <div className="chart-legend" aria-label="Grafik belgilari">
        {scenarios.map((scenario) => (
          <span className="legend-item" key={scenario.id}>
            <span className="legend-line" style={{ backgroundColor: scenario.color }} />
            {scenario.name} — balans
          </span>
        ))}
        <span className="legend-item">
          <span className="legend-line legend-line-dashed" />
          Jami kiritilgan pul
        </span>
      </div>
      <div className="chart-wrap">
        <ResponsiveContainer width="100%" height={height}>
          <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E7EAE5" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: '#6B7B73' }}
              tickLine={false}
              axisLine={false}
              minTickGap={20}
              tickFormatter={(value) => `${value}`}
            />
            <YAxis
              width={62}
              tickFormatter={(value) => formatCompact(Number(value))}
              tick={{ fontSize: 11, fill: '#6B7B73' }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<ChartTooltip scenarios={scenarios} />} />
            {scenarios.map((scenario) => (
              <Line
                key={`${scenario.id}-contributed`}
                type="monotone"
                dataKey={`${scenario.id}Contributed`}
                name={`${scenario.name} — kiritilgan pul`}
                stroke="#A6AFA9"
                strokeDasharray="5 5"
                strokeWidth={1.8}
                dot={false}
                activeDot={{ r: 3 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
            {scenarios.map((scenario) => (
              <Line
                key={`${scenario.id}-balance`}
                type="monotone"
                dataKey={`${scenario.id}Balance`}
                name={`${scenario.name} — balans`}
                stroke={scenario.color}
                strokeWidth={2.6}
                dot={false}
                activeDot={{ r: 4, fill: scenario.color }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
