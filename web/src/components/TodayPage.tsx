import { useEffect, useState } from 'react';
import axios from 'axios';
import {
  addSessionExercise,
  createSession,
  deleteSessionExercise,
  deleteSet,
  getSession,
  listExercises,
  listProgress,
  listSchedule,
  listSessions,
  updateSession,
  type Exercise,
  type ExerciseType,
  type ProgressEntry,
  type ScheduleEntry,
  type SessionDetail,
} from '../api/client';
import ExerciseLog from './ExerciseLog';
import ExercisePicker from './ExercisePicker';
import SessionNotes from './SessionNotes';
import SessionVideos from './SessionVideos';
import SleepLog from './SleepLog';
import PainLog from './PainLog';

interface TodayPageProps {
  onUnauthorized: () => void;
}

function todayISODate() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function progressKey(exerciseId: number | null, name: string): string {
  return exerciseId !== null ? `id:${exerciseId}` : `name:${name}`;
}

const TYPE_ORDER: ExerciseType[] = ['strength', 'cardio', 'stretch'];

const TYPE_LABELS: Record<ExerciseType, string> = {
  strength: 'Strength',
  cardio: 'Cardio',
  stretch: 'Stretch',
};

function groupByType<T>(items: T[], typeOf: (item: T) => ExerciseType): [ExerciseType, T[]][] {
  const groups = new Map<ExerciseType, T[]>();
  for (const item of items) {
    const type = typeOf(item);
    const list = groups.get(type);
    if (list) {
      list.push(item);
    } else {
      groups.set(type, [item]);
    }
  }
  return TYPE_ORDER.filter((type) => groups.has(type)).map((type) => [type, groups.get(type)!]);
}

// Builds a lookup of each exercise's most recent performance from BEFORE
// today, so today's cards can show a target to match or beat. Progress is
// ordered ascending by date, so later entries simply overwrite earlier ones,
// leaving the most recent per key.
function buildLastLookup(progress: ProgressEntry[], today: string): Map<string, ProgressEntry> {
  const map = new Map<string, ProgressEntry>();
  for (const entry of progress) {
    if (entry.performed_at >= today) continue;
    map.set(progressKey(entry.exercise_id, entry.exercise_name), entry);
  }
  return map;
}

function formatLastEntry(entry: ProgressEntry): string {
  if (entry.exercise_type === 'cardio') {
    const parts: string[] = [];
    if (entry.duration_seconds > 0) parts.push(`${(entry.duration_seconds / 60).toFixed(1)} min`);
    if (entry.distance > 0) parts.push(`${entry.distance} mi`);
    if (entry.avg_heart_rate > 0) parts.push(`${Math.round(entry.avg_heart_rate)} bpm avg`);
    return parts.join(' · ');
  }
  if (entry.exercise_type === 'stretch') {
    const parts = [`${entry.reps} reps`];
    if (entry.duration_seconds > 0) parts.push(`${entry.duration_seconds}s hold`);
    parts.push(`${entry.sets} sets`);
    return parts.join(' · ');
  }
  return `${entry.weight} lbs × ${entry.reps} reps × ${entry.sets} sets`;
}

function TodayPage({ onUnauthorized }: TodayPageProps) {
  const [scheduleToday, setScheduleToday] = useState<ScheduleEntry[]>([]);
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [progress, setProgress] = useState<ProgressEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [startingId, setStartingId] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  async function load() {
    try {
      const [entries, sessions] = await Promise.all([listSchedule(), listSessions()]);
      const today = new Date().getDay();
      setScheduleToday(entries.filter((e) => e.day_of_week === today));

      const todaySession = sessions.find((s) => s.performed_at === todayISODate());
      setDetail(todaySession ? await getSession(todaySession.id) : null);
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        onUnauthorized();
        return;
      }
      setError('Failed to load today');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    listExercises()
      .then(setExercises)
      .catch(() => {});
    listProgress()
      .then(setProgress)
      .catch(() => {});
  }, []);

  async function ensureSessionId() {
    return detail ? detail.session.id : createSession(todayISODate(), '');
  }

  async function handleStart(exerciseId: number) {
    setStartingId(exerciseId);
    setError('');
    try {
      const sessionId = await ensureSessionId();
      await addSessionExercise(sessionId, exerciseId);
      await load();
    } catch {
      setError('Failed to start exercise');
    } finally {
      setStartingId(null);
    }
  }

  async function handleAddOneOff(exercise: Exercise) {
    setError('');
    try {
      const sessionId = await ensureSessionId();
      await addSessionExercise(sessionId, exercise.id);
      setPickerOpen(false);
      await load();
    } catch {
      setError('Failed to add exercise');
    }
  }

  async function handleRemoveExercise(id: number) {
    try {
      await deleteSessionExercise(id);
      load();
    } catch {
      setError('Failed to remove exercise');
    }
  }

  async function handleRemoveSet(id: number) {
    try {
      await deleteSet(id);
      load();
    } catch {
      setError('Failed to remove set');
    }
  }

  async function handleSaveNotes(notes: string) {
    if (!detail) return;
    try {
      await updateSession(detail.session.id, detail.session.performed_at, notes);
      load();
    } catch {
      setError('Failed to save notes');
    }
  }

  if (loading) {
    return <div className="panel" />;
  }

  const scheduledExerciseIds = new Set(scheduleToday.map((e) => e.exercise_id));
  const extraExercises = detail?.exercises.filter((ex) => !scheduledExerciseIds.has(ex.exercise_id ?? -1)) ?? [];
  const doneCount = scheduleToday.filter((entry) => detail?.exercises.some((ex) => ex.exercise_id === entry.exercise_id)).length;
  const lastLookup = buildLastLookup(progress, todayISODate());
  function lastSummaryFor(exerciseId: number | null, name: string) {
    const last = lastLookup.get(progressKey(exerciseId, name));
    return last && formatLastEntry(last);
  }

  function typeForScheduleEntry(entry: ScheduleEntry): ExerciseType {
    const sessionExercise = detail?.exercises.find((ex) => ex.exercise_id === entry.exercise_id);
    if (sessionExercise) return sessionExercise.exercise_type;
    return exercises.find((ex) => ex.id === entry.exercise_id)?.exercise_type ?? 'strength';
  }

  const scheduleGroups = groupByType(scheduleToday, typeForScheduleEntry);
  const extraGroups = groupByType(extraExercises, (ex) => ex.exercise_type);

  const videoExercises = [
    ...scheduleToday.map((entry) => ({
      id: `schedule-${entry.id}`,
      name: entry.name,
      video_url: exercises.find((ex) => ex.id === entry.exercise_id)?.video_url ?? '',
    })),
    ...extraExercises,
  ];

  return (
    <div className="panel session-detail">
      {error && <p className="error">{error}</p>}

      {scheduleToday.length > 0 ? (
        <>
          <p className="progress">
            {doneCount} of {scheduleToday.length} logged
          </p>

          {scheduleGroups.map(([type, entries]) => (
            <div key={type} className="exercise-type-group">
              <h2 className="exercise-type-heading">{TYPE_LABELS[type]}</h2>
              <div className="exercise-grid">
                {entries.map((entry) => {
                  const sessionExercise = detail?.exercises.find((ex) => ex.exercise_id === entry.exercise_id);
                  const lastSummary = lastSummaryFor(entry.exercise_id, entry.name);
                  if (sessionExercise) {
                    return (
                      <ExerciseLog
                        key={entry.id}
                        exercise={sessionExercise}
                        onRemoveExercise={() => handleRemoveExercise(sessionExercise.id)}
                        onRemoveSet={handleRemoveSet}
                        onLogged={load}
                        lastSummary={lastSummary}
                      />
                    );
                  }
                  return (
                    <div key={entry.id} className="exercise-log todo">
                      <div className="exercise-row">
                        <span className="exercise-name">{entry.name}</span>
                        <button
                          type="button"
                          onClick={() => handleStart(entry.exercise_id)}
                          disabled={startingId === entry.exercise_id}
                        >
                          {startingId === entry.exercise_id ? 'Starting…' : 'Log'}
                        </button>
                      </div>
                      {lastSummary && <p className="last-performance">Last time: {lastSummary}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </>
      ) : (
        <p>Nothing scheduled for today.</p>
      )}

      {extraExercises.length > 0 && (
        <>
          <p className="progress">Extra</p>
          {extraGroups.map(([type, exs]) => (
            <div key={type} className="exercise-type-group">
              <h2 className="exercise-type-heading">{TYPE_LABELS[type]}</h2>
              <div className="exercise-grid">
                {exs.map((ex) => (
                  <ExerciseLog
                    key={ex.id}
                    exercise={ex}
                    onRemoveExercise={() => handleRemoveExercise(ex.id)}
                    onRemoveSet={handleRemoveSet}
                    onLogged={load}
                    lastSummary={lastSummaryFor(ex.exercise_id, ex.name)}
                  />
                ))}
              </div>
            </div>
          ))}
        </>
      )}

      <button type="button" onClick={() => setPickerOpen(true)}>
        + Add exercise
      </button>

      {pickerOpen && (
        <ExercisePicker exercises={exercises} onSelect={handleAddOneOff} onClose={() => setPickerOpen(false)} />
      )}

      <SleepLog />
      <PainLog />

      {detail && <SessionNotes notes={detail.session.notes} onSave={handleSaveNotes} />}

      <SessionVideos exercises={videoExercises} />
    </div>
  );
}

export default TodayPage;
