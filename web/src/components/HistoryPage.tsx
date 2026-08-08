import { useEffect, useState, type FormEvent } from 'react';
import axios from 'axios';
import { createSession, listProgress, listSessions, type ProgressEntry, type WorkoutSession } from '../api/client';
import ExerciseProgress from './ExerciseProgress';
import SessionDetailPage from './SessionDetailPage';

interface HistoryPageProps {
  onUnauthorized: () => void;
}

interface ProgressGroup {
  key: string;
  name: string;
  exerciseType: ProgressEntry['exercise_type'];
  entries: ProgressEntry[];
}

interface WeekGroup {
  key: string;
  label: string;
  sessions: WorkoutSession[];
}

function todayISODate() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function groupProgress(entries: ProgressEntry[]): ProgressGroup[] {
  const groups = new Map<string, ProgressGroup>();
  for (const entry of entries) {
    const key = entry.exercise_id !== null ? `id:${entry.exercise_id}` : `name:${entry.exercise_name}`;
    const existing = groups.get(key);
    if (existing) {
      existing.entries.push(entry);
    } else {
      groups.set(key, { key, name: entry.exercise_name, exerciseType: entry.exercise_type, entries: [entry] });
    }
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function groupSessionsByWeek(sessions: WorkoutSession[]): WeekGroup[] {
  const groups = new Map<string, WeekGroup>();
  for (const s of sessions) {
    const [y, m, d] = s.performed_at.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    const start = new Date(date);
    start.setDate(date.getDate() - date.getDay());
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const key = toISODate(start);

    const existing = groups.get(key);
    if (existing) {
      existing.sessions.push(s);
    } else {
      const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      groups.set(key, { key, label: `${fmt(start)} – ${fmt(end)}`, sessions: [s] });
    }
  }
  for (const group of groups.values()) {
    group.sessions.sort((a, b) => a.performed_at.localeCompare(b.performed_at));
  }
  return [...groups.values()];
}

function formatSessionChip(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const weekday = date.toLocaleDateString(undefined, { weekday: 'short' });
  return `${weekday} ${date.getDate()}`;
}

function HistoryPage({ onUnauthorized }: HistoryPageProps) {
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [progress, setProgress] = useState<ProgressEntry[]>([]);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newDate, setNewDate] = useState(todayISODate());
  const [newNotes, setNewNotes] = useState('');
  const [collapsedExercises, setCollapsedExercises] = useState<Set<string>>(new Set());

  function toggleExercise(key: string) {
    setCollapsedExercises((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function loadSessions() {
    listSessions()
      .then(setSessions)
      .catch((err) => {
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          onUnauthorized();
          return;
        }
        setError('Failed to load sessions');
      });
  }

  useEffect(() => {
    loadSessions();
    listProgress()
      .then(setProgress)
      .catch(() => {});
  }, []);

  async function handleCreateSession(e: FormEvent) {
    e.preventDefault();
    try {
      const id = await createSession(newDate, newNotes);
      setShowNewForm(false);
      setNewNotes('');
      loadSessions();
      setSelectedId(id);
    } catch {
      setError('Failed to create session');
    }
  }

  if (selectedId !== null) {
    return (
      <SessionDetailPage
        sessionId={selectedId}
        onBack={() => {
          setSelectedId(null);
          loadSessions();
        }}
        onUnauthorized={onUnauthorized}
      />
    );
  }

  const progressGroups = groupProgress(progress);
  const weekGroups = groupSessionsByWeek(sessions);
  const allCollapsed = progressGroups.length > 0 && progressGroups.every((g) => collapsedExercises.has(g.key));

  return (
    <div className="panel history">
      {error && <p className="error">{error}</p>}

      {progressGroups.length > 0 && (
        <>
          <div className="progress-header">
            <h2>Progress</h2>
            <button
              type="button"
              onClick={() =>
                setCollapsedExercises(allCollapsed ? new Set() : new Set(progressGroups.map((g) => g.key)))
              }
            >
              {allCollapsed ? 'Expand all' : 'Collapse all'}
            </button>
          </div>
          {progressGroups.map((group) => (
            <ExerciseProgress
              key={group.key}
              name={group.name}
              exerciseType={group.exerciseType}
              entries={group.entries}
              collapsed={collapsedExercises.has(group.key)}
              onToggle={() => toggleExercise(group.key)}
            />
          ))}
        </>
      )}

      {sessions.length === 0 ? (
        <p>No workout sessions yet.</p>
      ) : (
        <ul className="history-weeks">
          {weekGroups.map((week) => (
            <li key={week.key} className="history-week">
              <span className="history-week-label">{week.label}</span>
              <span className="history-week-sessions">
                {week.sessions.map((s) => (
                  <button key={s.id} type="button" className="link" onClick={() => setSelectedId(s.id)}>
                    {formatSessionChip(s.performed_at)}
                  </button>
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}

      {showNewForm ? (
        <form onSubmit={handleCreateSession} className="set-form">
          <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} required />
          <input value={newNotes} onChange={(e) => setNewNotes(e.target.value)} placeholder="Notes" />
          <button type="submit">Create</button>
          <button type="button" onClick={() => setShowNewForm(false)}>
            Cancel
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setShowNewForm(true)}>
          + New session
        </button>
      )}
    </div>
  );
}

export default HistoryPage;
