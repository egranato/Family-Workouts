import { useState, type PointerEvent } from 'react';

interface ChartPoint {
  date: string;
  value: number;
}

interface ProgressChartProps {
  title: string;
  color: string;
  points: ChartPoint[];
  formatValue?: (value: number) => string;
}

const WIDTH = 280;
const HEIGHT = 160;
const PAD_LEFT = 34;
const PAD_RIGHT = 12;
const PAD_TOP = 12;
const PAD_BOTTOM = 24;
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

function ProgressChart({ title, color, points, formatValue = (v) => `${v}` }: ProgressChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="progress-chart">
        <div className="progress-chart-title">{title}</div>
        <p className="progress-chart-empty">No data yet</p>
      </div>
    );
  }

  const maxValue = niceMax(Math.max(...points.map((p) => p.value)));

  function xFor(i: number) {
    return points.length === 1 ? PAD_LEFT + PLOT_WIDTH / 2 : PAD_LEFT + (i / (points.length - 1)) * PLOT_WIDTH;
  }
  function yFor(value: number) {
    return PAD_TOP + PLOT_HEIGHT - (value / maxValue) * PLOT_HEIGHT;
  }

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i)} ${yFor(p.value)}`).join(' ');

  function handlePointerMove(e: PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setHoverIndex(points.length === 1 ? 0 : Math.round(ratio * (points.length - 1)));
  }

  const hovered = hoverIndex !== null ? points[hoverIndex] : null;

  return (
    <div className="progress-chart">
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

        <path d={linePath} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

        {points.map((p, i) => (
          <circle key={p.date} cx={xFor(i)} cy={yFor(p.value)} r={4} fill={color} stroke="var(--bg)" strokeWidth={2} />
        ))}

        {hoverIndex !== null && (
          <line
            x1={xFor(hoverIndex)}
            x2={xFor(hoverIndex)}
            y1={PAD_TOP}
            y2={PAD_TOP + PLOT_HEIGHT}
            className="progress-chart-crosshair"
          />
        )}

        <text x={PAD_LEFT} y={HEIGHT - 6} className="progress-chart-axis-label">
          {formatDateShort(points[0].date)}
        </text>
        {points.length > 1 && (
          <text x={WIDTH - PAD_RIGHT} y={HEIGHT - 6} textAnchor="end" className="progress-chart-axis-label">
            {formatDateShort(points[points.length - 1].date)}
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

      {hovered && (
        <div className="progress-chart-tooltip">
          <span className="progress-chart-tooltip-value">{formatValue(hovered.value)}</span>
          <span className="progress-chart-tooltip-date">{formatDateShort(hovered.date)}</span>
        </div>
      )}
    </div>
  );
}

export default ProgressChart;
