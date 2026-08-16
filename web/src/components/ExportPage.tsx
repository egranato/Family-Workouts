import { useEffect, useState } from 'react';
import { listPain, listProgress, listSleep, type PainEntry, type ProgressEntry, type SleepEntry } from '../api/client';
import { downloadCsv, type CsvColumn } from '../lib/csv';

interface ExportPageProps {
  onBack: () => void;
}

const IMPACT_LABELS: Record<string, string> = {
  noticeable: 'Noticeable',
  modified_activity: 'Modified activity',
  stopped_activity: 'Stopped activity',
};

interface ExportTableProps<T> {
  title: string;
  filename: string;
  columns: CsvColumn<T>[];
  rows: T[];
}

function ExportTable<T>({ title, filename, columns, rows }: ExportTableProps<T>) {
  return (
    <section className="export-section">
      <div className="export-section-header">
        <h2>{title}</h2>
        <button type="button" onClick={() => downloadCsv(filename, columns, rows)} disabled={rows.length === 0}>
          Download CSV
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="last-performance">Nothing logged yet.</p>
      ) : (
        <div className="export-table-wrapper">
          <table>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.key}>{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  {columns.map((c) => (
                    <td key={c.key}>{c.display ? c.display(row) : c.value(row)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ExportPage({ onBack }: ExportPageProps) {
  const [progress, setProgress] = useState<ProgressEntry[]>([]);
  const [sleep, setSleep] = useState<SleepEntry[]>([]);
  const [pain, setPain] = useState<PainEntry[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    listProgress()
      .then(setProgress)
      .catch(() => setError('Failed to load exercise data'));
    listSleep()
      .then(setSleep)
      .catch(() => setError('Failed to load sleep data'));
    listPain()
      .then(setPain)
      .catch(() => setError('Failed to load pain data'));
  }, []);

  const strength = progress.filter((p) => p.exercise_type === 'strength');
  const cardio = progress.filter((p) => p.exercise_type === 'cardio');
  const stretch = progress.filter((p) => p.exercise_type === 'stretch');

  const strengthColumns: CsvColumn<ProgressEntry>[] = [
    { key: 'date', label: 'Date', value: (r) => r.performed_at },
    { key: 'exercise', label: 'Exercise', value: (r) => r.exercise_name },
    { key: 'sets', label: 'Sets', value: (r) => r.sets },
    { key: 'reps', label: 'Reps', value: (r) => r.reps },
    { key: 'weight', label: 'Weight (lbs)', value: (r) => r.weight, display: (r) => (r.weight === 0 ? 'Body Weight' : r.weight) },
  ];

  const cardioColumns: CsvColumn<ProgressEntry>[] = [
    { key: 'date', label: 'Date', value: (r) => r.performed_at },
    { key: 'exercise', label: 'Exercise', value: (r) => r.exercise_name },
    { key: 'duration', label: 'Duration (sec)', value: (r) => r.duration_seconds },
    { key: 'distance', label: 'Distance (mi)', value: (r) => r.distance },
    { key: 'hr', label: 'Avg heart rate (bpm)', value: (r) => Math.round(r.avg_heart_rate) },
  ];

  const stretchColumns: CsvColumn<ProgressEntry>[] = [
    { key: 'date', label: 'Date', value: (r) => r.performed_at },
    { key: 'exercise', label: 'Exercise', value: (r) => r.exercise_name },
    { key: 'sets', label: 'Sets', value: (r) => r.sets },
    { key: 'reps', label: 'Reps', value: (r) => r.reps },
    { key: 'hold', label: 'Hold time (sec)', value: (r) => r.duration_seconds },
  ];

  const sleepColumns: CsvColumn<SleepEntry>[] = [
    { key: 'date', label: 'Date', value: (r) => r.performed_at },
    { key: 'hours', label: 'Hours', value: (r) => r.hours },
    { key: 'quality', label: 'Quality (0-10)', value: (r) => r.quality },
    { key: 'note', label: 'Note', value: (r) => r.note },
  ];

  const painColumns: CsvColumn<PainEntry>[] = [
    { key: 'date', label: 'Date', value: (r) => r.performed_at },
    { key: 'location', label: 'Location', value: (r) => r.location },
    { key: 'severity', label: 'Severity (0-10)', value: (r) => r.severity },
    { key: 'impact', label: 'Impact', value: (r) => IMPACT_LABELS[r.impact] ?? r.impact },
    { key: 'note', label: 'Note', value: (r) => r.note },
  ];

  return (
    <div className="panel export">
      <button type="button" className="link" onClick={onBack}>
        ← Back to profile
      </button>

      {error && <p className="error">{error}</p>}

      <ExportTable title="Strength" filename="strength.csv" columns={strengthColumns} rows={strength} />
      <ExportTable title="Cardio" filename="cardio.csv" columns={cardioColumns} rows={cardio} />
      <ExportTable title="Stretch" filename="stretch.csv" columns={stretchColumns} rows={stretch} />
      <ExportTable title="Sleep" filename="sleep.csv" columns={sleepColumns} rows={sleep} />
      <ExportTable title="Pain" filename="pain.csv" columns={painColumns} rows={pain} />
    </div>
  );
}

export default ExportPage;
