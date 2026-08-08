import { useEffect, useState } from 'react';
import axios from 'axios';
import {
  addSessionExercise,
  deleteSessionExercise,
  deleteSet,
  getSession,
  listExercises,
  updateSession,
  type Exercise,
  type SessionDetail,
} from '../api/client';
import { formatFriendlyDate } from '../lib/date';
import ExerciseLog from './ExerciseLog';
import ExercisePicker from './ExercisePicker';
import SessionNotes from './SessionNotes';
import SessionVideos from './SessionVideos';

interface SessionDetailPageProps {
  sessionId: number;
  onBack: () => void;
  onUnauthorized: () => void;
}

function SessionDetailPage({ sessionId, onBack, onUnauthorized }: SessionDetailPageProps) {
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState('');

  function load() {
    getSession(sessionId)
      .then(setDetail)
      .catch((err) => {
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          onUnauthorized();
          return;
        }
        setError('Failed to load session');
      });
  }

  useEffect(() => {
    load();
    listExercises()
      .then(setExercises)
      .catch(() => {});
  }, [sessionId]);

  async function handleAddExercise(exercise: Exercise) {
    try {
      await addSessionExercise(sessionId, exercise.id);
      setPickerOpen(false);
      load();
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
      await updateSession(sessionId, detail.session.performed_at, notes);
      load();
    } catch {
      setError('Failed to save notes');
    }
  }

  if (!detail) {
    return (
      <div className="panel">
        <button type="button" onClick={onBack}>
          ← Back
        </button>
        {error && <p className="error">{error}</p>}
      </div>
    );
  }

  return (
    <div className="panel session-detail">
      <button type="button" onClick={onBack}>
        ← Back
      </button>
      <h2>{formatFriendlyDate(detail.session.performed_at)}</h2>
      {error && <p className="error">{error}</p>}

      {detail.exercises.map((ex) => (
        <ExerciseLog
          key={ex.id}
          exercise={ex}
          onRemoveExercise={() => handleRemoveExercise(ex.id)}
          onRemoveSet={handleRemoveSet}
          onLogged={load}
        />
      ))}

      <button type="button" onClick={() => setPickerOpen(true)}>
        + Add exercise
      </button>

      {pickerOpen && (
        <ExercisePicker exercises={exercises} onSelect={handleAddExercise} onClose={() => setPickerOpen(false)} />
      )}

      <SessionNotes notes={detail.session.notes} onSave={handleSaveNotes} />

      <SessionVideos exercises={detail.exercises} />
    </div>
  );
}

export default SessionDetailPage;
