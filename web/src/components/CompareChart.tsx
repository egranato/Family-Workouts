import { useState, type PointerEvent } from 'react';

interface ComparePoint {
  date: string;
  value: number;
}

interface CompareSeries {
  key: string;
  label: string;
  color: string;
  points: ComparePoint[];
}

interface CompareChartProps {
  title: string;
  series: CompareSeries[];
  formatValue?: (value: number) => string;
}

const WIDTH = 560;
const HEIGHT = 200;
const PAD_LEFT = 40;
const PAD_RIGHT = 16;
const PAD_TOP = 16;
const PAD_BOTTOM = 28;
const PLOT_WIDTH = WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = HEIGHT - PAD_TOP - PAD_BOTTOM;

function niceMax(max: number): number {
  if (max <= 0) return 1;
  const magnitude = Math.pow(10, Math.floor(Math.log10(max)));
  const residual = max / magnitude;
  let niceResidual;
  if (residual > 5) niceResidual = 10;
  else if (residual > 2) niceResidual = 5;
  else if (residual > 1) niceResidual = 2;
  else niceResidual = 1;
  return niceResidual * magnitude;
}

function formatDateShort(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function CompareChart({ title, series, formatValue = (v) => `${v}` }: CompareChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const activeSeries = series.filter((s) => s.points.length > 0);
  const domain = [...new Set(activeSeries.flatMap((s) => s.points.map((p) => p.date)))].sort();

  if (activeSeries.length === 0 || domain.length === 0) {
    return (
      <div className="compare-chart">
        <div className="progress-chart-title">{title}</div>
        <p className="progress-chart-empty">No data yet</p>
      </div>
    );
  }

  const maxValue = niceMax(Math.max(...activeSeries.flatMap((s) => s.points.map((p) => p.value))));

  function xForDate(date: string) {
    const index = domain.indexOf(date);
    return domain.length === 1 ? PAD_LEFT + PLOT_WIDTH / 2 : PAD_LEFT + (index / (domain.length - 1)) * PLOT_WIDTH;
  }
  function yFor(value: number) {
    return PAD_TOP + PLOT_HEIGHT - (value / maxValue) * PLOT_HEIGHT;
  }

  function handlePointerMove(e: PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setHoverIndex(domain.length === 1 ? 0 : Math.round(ratio * (domain.length - 1)));
  }

  const hoverDate = hoverIndex !== null ? domain[hoverIndex] : null;

  return (
    <div className="compare-chart">
      <div className="progress-chart-title">{title}</div>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="progress-chart-svg" role="img" aria-label={title}>
        {[0, 0.5, 1].map((t) => {
          const y = PAD_TOP + PLOT_HEIGHT * (1 - t);
          return <line key={t} x1={PAD_LEFT} x2={WIDTH - PAD_RIGHT} y1={y} y2={y} className="progress-chart-grid" />;
        })}

        <text x={PAD_LEFT - 6} y={PAD_TOP + 4} textAnchor="end" className="progress-chart-axis-label">
          {Math.round(maxValue)}
        </text>
        <text x={PAD_LEFT - 6} y={PAD_TOP + PLOT_HEIGHT + 4} textAnchor="end" className="progress-chart-axis-label">
          0
        </text>

        {activeSeries.map((s) => {
          const path = s.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xForDate(p.date)} ${yFor(p.value)}`).join(' ');
          return (
            <g key={s.key}>
              <path d={path} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {s.points.map((p) => (
                <circle
                  key={p.date}
                  cx={xForDate(p.date)}
                  cy={yFor(p.value)}
                  r={4}
                  fill={s.color}
                  stroke="var(--bg)"
                  strokeWidth={2}
                />
              ))}
            </g>
          );
        })}

        {hoverIndex !== null && (
          <line
            x1={xForDate(domain[hoverIndex])}
            x2={xForDate(domain[hoverIndex])}
            y1={PAD_TOP}
            y2={PAD_TOP + PLOT_HEIGHT}
            className="progress-chart-crosshair"
          />
        )}

        <text x={PAD_LEFT} y={HEIGHT - 6} className="progress-chart-axis-label">
          {formatDateShort(domain[0])}
        </text>
        {domain.length > 1 && (
          <text x={WIDTH - PAD_RIGHT} y={HEIGHT - 6} textAnchor="end" className="progress-chart-axis-label">
            {formatDateShort(domain[domain.length - 1])}
          </text>
        )}

        <rect
          x={PAD_LEFT}
          y={PAD_TOP}
          width={PLOT_WIDTH}
          height={PLOT_HEIGHT}
          fill="transparent"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverIndex(null)}
        />
      </svg>

      <div className="compare-legend">
        {activeSeries.map((s) => (
          <span key={s.key} className="compare-legend-item">
            <span className="compare-legend-swatch" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>

      {hoverDate && (
        <div className="progress-chart-tooltip compare-tooltip">
          <span className="progress-chart-tooltip-date">{formatDateShort(hoverDate)}</span>
          {activeSeries.map((s) => {
            const point = s.points.find((p) => p.date === hoverDate);
            if (!point) return null;
            return (
              <span key={s.key} className="compare-tooltip-row">
                <span className="compare-legend-swatch" style={{ background: s.color }} />
                <span className="progress-chart-tooltip-value">{formatValue(point.value)}</span>
                <span className="progress-chart-tooltip-date">{s.label}</span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default CompareChart;
