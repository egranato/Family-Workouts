import { useEffect, useState, type FormEvent } from 'react';
import { createExercise, deleteExercise, listExercises, updateExercise, type Exercise, type ExerciseType } from '../api/client';
import VideoEmbed from './VideoEmbed';

function exerciseTypeLabel(type: ExerciseType): string {
  if (type === 'cardio') return 'Cardio';
  if (type === 'stretch') return 'Stretch';
  return 'Strength';
}

function normalizeExerciseName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function stripTrailingS(name: string): string {
  return name.endsWith('s') ? name.slice(0, -1) : name;
}

// Loose enough to catch "Pull Ups" vs "Pull-ups" vs "Pullup" while typing a
// new exercise name, without being a full fuzzy-match library.
function isLikelyDuplicate(a: string, b: string): boolean {
  const na = normalizeExerciseName(a);
  const nb = normalizeExerciseName(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (stripTrailingS(na) === stripTrailingS(nb)) return true;
  return na.length >= 3 && nb.length >= 3 && (na.includes(nb) || nb.includes(na));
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
  const [editName, setEditName] = useState('');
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
    setEditName(ex.name);
    setEditVideoUrl(ex.video_url);
  }

  async function handleEditSave(e: FormEvent, ex: Exercise) {
    e.preventDefault();
    try {
      await updateExercise(ex.id, editName, editVideoUrl, ex.exercise_type);
      setEditingId(null);
      load();
    } catch {
      setError('Failed to update exercise');
    }
  }

  const trimmedName = name.trim();
  const showingDuplicates = trimmedName.length > 0;
  const potentialDuplicates = showingDuplicates ? exercises.filter((ex) => isLikelyDuplicate(ex.name, trimmedName)) : [];
  const listToShow = showingDuplicates ? potentialDuplicates : exercises;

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
          <h2>{showingDuplicates ? 'Possible matches' : 'Exercises'}</h2>
          {showingDuplicates && potentialDuplicates.length === 0 && <p className="last-performance">No matches — this looks new.</p>}
          <ul className="exercise-list">
            {listToShow.map((ex) => (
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
                      Edit
                    </button>
                    <button type="button" onClick={() => handleDelete(ex.id)}>
                      Delete
                    </button>
                  </div>
                </div>

                {editingId === ex.id ? (
                  <form className="set-form" onSubmit={(e) => handleEditSave(e, ex)}>
                    <input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Name" required autoFocus />
                    <input
                      value={editVideoUrl}
                      onChange={(e) => setEditVideoUrl(e.target.value)}
                      placeholder="https://youtube.com/..."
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
