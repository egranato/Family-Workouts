import { useEffect, useState, type FormEvent } from 'react';
import { createExercise, deleteExercise, listExercises, updateExercise, type Exercise, type ExerciseType } from '../api/client';
import VideoEmbed from './VideoEmbed';

function exerciseTypeLabel(type: ExerciseType): string {
  if (type === 'cardio') return 'Cardio';
  if (type === 'stretch') return 'Stretch';
  return 'Strength';
}

function ExerciseLibraryPage() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [name, setName] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [exerciseType, setExerciseType] = useState<ExerciseType>('strength');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editVideoUrl, setEditVideoUrl] = useState('');

  function load() {
    listExercises()
      .then(setExercises)
      .catch(() => setError('Failed to load exercises'));
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await createExercise(name, videoUrl, exerciseType);
      setName('');
      setVideoUrl('');
      load();
    } catch {
      setError('Failed to add exercise');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    try {
      await deleteExercise(id);
      load();
    } catch {
      setError('Failed to delete exercise');
    }
  }

  function handleEditStart(ex: Exercise) {
    setEditingId(ex.id);
    setEditVideoUrl(ex.video_url);
  }

  async function handleEditSave(e: FormEvent, ex: Exercise) {
    e.preventDefault();
    try {
      await updateExercise(ex.id, ex.name, editVideoUrl, ex.exercise_type);
      setEditingId(null);
      load();
    } catch {
      setError('Failed to update exercise');
    }
  }

  return (
    <div className="panel exercise-library">
      {error && <p className="error">{error}</p>}

      <div className="exercise-library-columns">
        <form onSubmit={handleSubmit}>
          <h2>Add an exercise</h2>
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            Reference video URL
            <input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://youtube.com/..." />
          </label>
          <label>
            Type
            <select value={exerciseType} onChange={(e) => setExerciseType(e.target.value as ExerciseType)}>
              <option value="strength">Strength</option>
              <option value="cardio">Cardio</option>
              <option value="stretch">Stretch</option>
            </select>
          </label>
          <button type="submit" disabled={submitting || !name}>
            {submitting ? 'Adding…' : 'Add exercise'}
          </button>
        </form>

        <div>
          <h2>Exercises</h2>
          <ul className="exercise-list">
            {exercises.map((ex) => (
              <li key={ex.id}>
                <div className="exercise-row">
                  {ex.video_url ? (
                    <button type="button" className="link" onClick={() => setExpandedId(expandedId === ex.id ? null : ex.id)}>
                      {ex.name}
                      {ex.exercise_type !== 'strength' && <span className="exercise-type-badge">{exerciseTypeLabel(ex.exercise_type)}</span>}
                    </button>
                  ) : (
                    <span className="exercise-name-plain">
                      {ex.name}
                      {ex.exercise_type !== 'strength' && <span className="exercise-type-badge">{exerciseTypeLabel(ex.exercise_type)}</span>}
                    </span>
                  )}
                  <div className="entry-actions">
                    <button type="button" onClick={() => handleEditStart(ex)}>
                      {ex.video_url ? 'Edit video' : 'Add video'}
                    </button>
                    <button type="button" onClick={() => handleDelete(ex.id)}>
                      Delete
                    </button>
                  </div>
                </div>

                {editingId === ex.id ? (
                  <form className="set-form" onSubmit={(e) => handleEditSave(e, ex)}>
                    <input
                      value={editVideoUrl}
                      onChange={(e) => setEditVideoUrl(e.target.value)}
                      placeholder="https://youtube.com/..."
                      autoFocus
                    />
                    <button type="submit">Save</button>
                    <button type="button" onClick={() => setEditingId(null)}>
                      Cancel
                    </button>
                  </form>
                ) : (
                  expandedId === ex.id && ex.video_url && <VideoEmbed url={ex.video_url} />
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default ExerciseLibraryPage;
