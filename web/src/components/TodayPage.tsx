import { useEffect, useState } from 'react';
import axios from 'axios';
import {
  addSessionExercise,
  createSession,
  deleteSessionExercise,
  deleteSet,
  getSession,
  listExercises,
  listSchedule,
  listSessions,
  updateSession,
  type Exercise,
  type ScheduleEntry,
  type SessionDetail,
} from '../api/client';
import ExerciseLog from './ExerciseLog';
import ExercisePicker from './ExercisePicker';
import SessionNotes from './SessionNotes';
import SessionVideos from './SessionVideos';

interface TodayPageProps {
  onUnauthorized: () => void;
}

function todayISODate() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function TodayPage({ onUnauthorized }: TodayPageProps) {
  const [scheduleToday, setScheduleToday] = useState<ScheduleEntry[]>([]);
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [exercises, setExercises] = useState<Exercise[]>([]);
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

          <div className="exercise-grid">
            {scheduleToday.map((entry) => {
              const sessionExercise = detail?.exercises.find((ex) => ex.exercise_id === entry.exercise_id);
              if (sessionExercise) {
                return (
                  <ExerciseLog
                    key={entry.id}
                    exercise={sessionExercise}
                    onRemoveExercise={() => handleRemoveExercise(sessionExercise.id)}
                    onRemoveSet={handleRemoveSet}
                    onLogged={load}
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
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <p>Nothing scheduled for today.</p>
      )}

      {extraExercises.length > 0 && (
        <>
          <p className="progress">Extra</p>
          <div className="exercise-grid">
            {extraExercises.map((ex) => (
              <ExerciseLog
                key={ex.id}
                exercise={ex}
                onRemoveExercise={() => handleRemoveExercise(ex.id)}
                onRemoveSet={handleRemoveSet}
                onLogged={load}
              />
            ))}
          </div>
        </>
      )}

      <button type="button" onClick={() => setPickerOpen(true)}>
        + Add exercise
      </button>

      {pickerOpen && (
        <ExercisePicker exercises={exercises} onSelect={handleAddOneOff} onClose={() => setPickerOpen(false)} />
      )}

      {detail && <SessionNotes notes={detail.session.notes} onSave={handleSaveNotes} />}

      <SessionVideos exercises={videoExercises} />
    </div>
  );
}

export default TodayPage;
