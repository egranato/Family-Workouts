import type { ProgressEntry } from '../api/client';
import ProgressChart from './ProgressChart';

interface ExerciseProgressProps {
  name: string;
  exerciseType: ProgressEntry['exercise_type'];
  entries: ProgressEntry[];
  collapsed: boolean;
  onToggle: () => void;
}

function ExerciseProgress({ name, exerciseType, entries, collapsed, onToggle }: ExerciseProgressProps) {
  const isCardio = exerciseType === 'cardio';
  const isStretch = exerciseType === 'stretch';

  const charts = isCardio
    ? [
        {
          title: 'Duration (min)',
          color: 'var(--chart-series-1)',
          points: entries.filter((e) => e.duration_seconds > 0).map((e) => ({ date: e.performed_at, value: e.duration_seconds / 60 })),
          formatValue: (v: number) => `${v.toFixed(1)} min`,
        },
        {
          title: 'Distance (mi)',
          color: 'var(--chart-series-2)',
          points: entries.filter((e) => e.distance > 0).map((e) => ({ date: e.performed_at, value: e.distance })),
          formatValue: (v: number) => `${v} mi`,
        },
        {
          title: 'Avg heart rate (bpm)',
          color: 'var(--chart-series-3)',
          points: entries.filter((e) => e.avg_heart_rate > 0).map((e) => ({ date: e.performed_at, value: Math.round(e.avg_heart_rate) })),
          formatValue: (v: number) => `${v} bpm`,
        },
      ]
    : isStretch
      ? [
          {
            title: 'Reps',
            color: 'var(--chart-series-1)',
            points: entries.map((e) => ({ date: e.performed_at, value: e.reps })),
            formatValue: (v: number) => `${v} reps`,
          },
          {
            title: 'Hold time (sec)',
            color: 'var(--chart-series-2)',
            points: entries.filter((e) => e.duration_seconds > 0).map((e) => ({ date: e.performed_at, value: e.duration_seconds })),
            formatValue: (v: number) => `${v}s`,
          },
          {
            title: 'Sets',
            color: 'var(--chart-series-3)',
            points: entries.map((e) => ({ date: e.performed_at, value: e.sets })),
            formatValue: (v: number) => `${v} sets`,
          },
        ]
      : [
          {
            title: 'Weight (lbs)',
            color: 'var(--chart-series-1)',
            points: entries.map((e) => ({ date: e.performed_at, value: e.weight })),
            formatValue: (v: number) => `${v} lbs`,
          },
          {
            title: 'Reps',
            color: 'var(--chart-series-2)',
            points: entries.map((e) => ({ date: e.performed_at, value: e.reps })),
            formatValue: (v: number) => `${v} reps`,
          },
          {
            title: 'Sets',
            color: 'var(--chart-series-3)',
            points: entries.map((e) => ({ date: e.performed_at, value: e.sets })),
            formatValue: (v: number) => `${v} sets`,
          },
        ];

  return (
    <div className="progress-exercise">
      <button type="button" className="progress-exercise-toggle" onClick={onToggle} aria-expanded={!collapsed}>
        <span className="progress-exercise-caret">{collapsed ? '▸' : '▾'}</span>
        <h3>{name}</h3>
      </button>
      {!collapsed && (
        <div className="progress-charts">
          {charts.map((c) => (
            <ProgressChart key={c.title} title={c.title} color={c.color} points={c.points} formatValue={c.formatValue} />
          ))}
        </div>
      )}
    </div>
  );
}

export default ExerciseProgress;
