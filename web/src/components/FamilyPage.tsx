import { useEffect, useState } from 'react';
import {
  getTodayActivity,
  listActivityProgress,
  listRecentActivity,
  type ActivityProgressEntry,
  type ActivitySession,
  type ExerciseType,
} from '../api/client';
import CompareChart from './CompareChart';
import { formatFriendlyDate } from '../lib/date';

const SERIES_COLORS = [
  'var(--chart-series-1)',
  'var(--chart-series-2)',
  'var(--chart-series-3)',
  'var(--chart-series-4)',
  'var(--chart-series-5)',
  'var(--chart-series-6)',
];

interface CompareGroup {
  key: string;
  name: string;
  exerciseType: ExerciseType;
  users: { userId: number; label: string; entries: ActivityProgressEntry[] }[];
}

function todayISODate() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function groupCompare(entries: ActivityProgressEntry[]): CompareGroup[] {
  const groups = new Map<string, CompareGroup>();
  for (const entry of entries) {
    const groupKey = entry.exercise_id !== null ? `id:${entry.exercise_id}` : `name:${entry.exercise_name}`;
    let group = groups.get(groupKey);
    if (!group) {
      group = { key: groupKey, name: entry.exercise_name, exerciseType: entry.exercise_type, users: [] };
      groups.set(groupKey, group);
    }
    let user = group.users.find((u) => u.userId === entry.user_id);
    if (!user) {
      user = { userId: entry.user_id, label: entry.display_name || entry.username, entries: [] };
      group.users.push(user);
    }
    user.entries.push(entry);
  }
  const result = [...groups.values()];
  result.forEach((g) => g.users.sort((a, b) => a.label.localeCompare(b.label)));
  return result.sort((a, b) => a.name.localeCompare(b.name));
}

function FamilyPage() {
  const [today, setToday] = useState<ActivitySession[]>([]);
  const [recent, setRecent] = useState<ActivitySession[]>([]);
  const [compareEntries, setCompareEntries] = useState<ActivityProgressEntry[]>([]);
  const [selectedKey, setSelectedKey] = useState<string>('');
  const [error, setError] = useState('');

  useEffect(() => {
    getTodayActivity(todayISODate())
      .then(setToday)
      .catch(() => setError('Failed to load today'));
    listRecentActivity()
      .then(setRecent)
      .catch(() => setError('Failed to load recent activity'));
    listActivityProgress()
      .then(setCompareEntries)
      .catch(() => setError('Failed to load progress'));
  }, []);

  const compareGroups = groupCompare(compareEntries);
  const selected = compareGroups.find((g) => g.key === selectedKey) ?? compareGroups[0];

  const isCardio = selected?.exerciseType === 'cardio';
  const isStretch = selected?.exerciseType === 'stretch';
  const metrics = isCardio
    ? [
        { title: 'Duration (min)', get: (e: ActivityProgressEntry) => (e.duration_seconds > 0 ? e.duration_seconds / 60 : null), format: (v: number) => `${v.toFixed(1)} min` },
        { title: 'Distance (mi)', get: (e: ActivityProgressEntry) => (e.distance > 0 ? e.distance : null), format: (v: number) => `${v} mi` },
        { title: 'Avg heart rate (bpm)', get: (e: ActivityProgressEntry) => (e.avg_heart_rate > 0 ? Math.round(e.avg_heart_rate) : null), format: (v: number) => `${v} bpm` },
      ]
    : isStretch
      ? [
          { title: 'Reps', get: (e: ActivityProgressEntry) => e.reps, format: (v: number) => `${v} reps` },
          { title: 'Hold time (sec)', get: (e: ActivityProgressEntry) => (e.duration_seconds > 0 ? e.duration_seconds : null), format: (v: number) => `${v}s` },
          { title: 'Sets', get: (e: ActivityProgressEntry) => e.sets, format: (v: number) => `${v} sets` },
        ]
      : [
          { title: 'Weight (lbs)', get: (e: ActivityProgressEntry) => e.weight, format: (v: number) => `${v} lbs` },
          { title: 'Reps', get: (e: ActivityProgressEntry) => e.reps, format: (v: number) => `${v} reps` },
          { title: 'Sets', get: (e: ActivityProgressEntry) => e.sets, format: (v: number) => `${v} sets` },
        ];

  return (
    <div className="panel family">
      {error && <p className="error">{error}</p>}

      <h2>Today</h2>
      <div className="family-today">
        {today.map((s) => (
          <div key={s.user_id} className="family-today-card">
            <span className="family-today-name">{s.display_name || s.username}</span>
            {s.exercises.length > 0 ? (
              <span className="family-today-exercises">{s.exercises.join(', ')}</span>
            ) : (
              <span className="family-today-empty">Nothing logged yet</span>
            )}
          </div>
        ))}
      </div>

      {compareGroups.length > 0 && (
        <>
          <h2>Compare</h2>
          <label>
            Exercise
            <select value={selected?.key ?? ''} onChange={(e) => setSelectedKey(e.target.value)}>
              {compareGroups.map((g) => (
                <option key={g.key} value={g.key}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>

          {selected && (
            <div className="progress-charts">
              {metrics.map((metric) => (
                <CompareChart
                  key={metric.title}
                  title={metric.title}
                  formatValue={metric.format}
                  series={selected.users.map((u, i) => ({
                    key: String(u.userId),
                    label: u.label,
                    color: SERIES_COLORS[i % SERIES_COLORS.length],
                    points: u.entries
                      .map((e) => ({ date: e.performed_at, value: metric.get(e) }))
                      .filter((p): p is { date: string; value: number } => p.value !== null),
                  }))}
                />
              ))}
            </div>
          )}
        </>
      )}

      <h2>Recent activity</h2>
      {recent.length === 0 ? (
        <p>No activity yet.</p>
      ) : (
        <ul className="family-recent">
          {recent.map((s, i) => (
            <li key={i}>
              <span className="family-recent-name">{s.display_name || s.username}</span>
              <span className="family-recent-date">{formatFriendlyDate(s.performed_at)}</span>
              <span className="family-recent-exercises">{s.exercises.join(', ') || 'No exercises logged'}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default FamilyPage;
