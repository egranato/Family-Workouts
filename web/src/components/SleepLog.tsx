import { useEffect, useState, type FormEvent } from 'react';
import { deleteSleep, listSleep, upsertSleep } from '../api/client';

function todayISODate() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function SleepLog() {
  const [today] = useState(todayISODate());
  const [entryId, setEntryId] = useState<number | null>(null);
  const [hours, setHours] = useState('');
  const [quality, setQuality] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    listSleep()
      .then((entries) => {
        const existing = entries.find((e) => e.performed_at === today);
        if (existing) {
          setEntryId(existing.id);
          setHours(String(existing.hours));
          setQuality(String(existing.quality));
          setNote(existing.note);
        }
      })
      .catch(() => setError('Failed to load sleep'));
  }, [today]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const id = await upsertSleep(today, Number(hours) || 0, Number(quality) || 0, note);
      setEntryId(id);
    } catch {
      setError('Failed to save sleep');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (entryId === null) return;
    try {
      await deleteSleep(entryId);
      setEntryId(null);
      setHours('');
      setQuality('');
      setNote('');
    } catch {
      setError('Failed to delete sleep entry');
    }
  }

  return (
    <div className="sleep-log">
      <h2>Sleep</h2>
      {error && <p className="error">{error}</p>}
      <form onSubmit={handleSubmit} className="set-form">
        <input
          type="number"
          placeholder="Hours"
          value={hours}
          onChange={(e) => setHours(e.target.value)}
          step="0.25"
          min={0}
          required
        />
        <input
          type="number"
          placeholder="Quality (0-10)"
          value={quality}
          onChange={(e) => setQuality(e.target.value)}
          min={0}
          max={10}
          required
        />
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Notes (optional)" />
        <button type="submit" disabled={saving}>
          {saving ? 'Saving…' : entryId !== null ? 'Update' : 'Save'}
        </button>
        {entryId !== null && (
          <button type="button" onClick={handleDelete}>
            Delete
          </button>
        )}
      </form>
    </div>
  );
}

export default SleepLog;
