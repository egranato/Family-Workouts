import { useEffect, useState, type FormEvent } from 'react';
import { createPain, deletePain, listPain, type PainEntry, type PainImpact } from '../api/client';

function todayISODate() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

const IMPACT_LABELS: Record<PainImpact, string> = {
  noticeable: 'Noticeable',
  modified_activity: 'Modified activity',
  stopped_activity: 'Stopped activity',
};

function PainLog() {
  const [today] = useState(todayISODate());
  const [entries, setEntries] = useState<PainEntry[]>([]);
  const [location, setLocation] = useState('');
  const [severity, setSeverity] = useState('');
  const [impact, setImpact] = useState<PainImpact>('noticeable');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function load() {
    listPain()
      .then(setEntries)
      .catch(() => setError('Failed to load pain entries'));
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!location.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      await createPain(today, location.trim(), Number(severity) || 0, impact, note);
      setLocation('');
      setSeverity('');
      setImpact('noticeable');
      setNote('');
      load();
    } catch {
      setError('Failed to add pain entry');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    try {
      await deletePain(id);
      load();
    } catch {
      setError('Failed to delete pain entry');
    }
  }

  const todayEntries = entries.filter((e) => e.performed_at === today);

  return (
    <div className="pain-log">
      <h2>Pain</h2>
      {error && <p className="error">{error}</p>}

      {todayEntries.length > 0 && (
        <ul className="pain-entries">
          {todayEntries.map((e) => (
            <li key={e.id}>
              <span>
                {e.location} — {e.severity}/10 · {IMPACT_LABELS[e.impact]}
                {e.note && ` · ${e.note}`}
              </span>
              <button type="button" onClick={() => handleDelete(e.id)}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleSubmit} className="set-form">
        <input
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Location (e.g. left shin)"
          required
        />
        <input
          type="number"
          placeholder="Severity (0-10)"
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          min={0}
          max={10}
          required
        />
        <select value={impact} onChange={(e) => setImpact(e.target.value as PainImpact)}>
          <option value="noticeable">Noticeable</option>
          <option value="modified_activity">Modified activity</option>
          <option value="stopped_activity">Stopped activity</option>
        </select>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Notes (optional)" />
        <button type="submit" disabled={submitting}>
          Add entry
        </button>
      </form>
    </div>
  );
}

export default PainLog;
