import { useEffect, useState } from 'react';
import {
  createScheduleEntry,
  deleteScheduleEntry,
  listExercises,
  listSchedule,
  updateScheduleEntryPosition,
  type Exercise,
  type ScheduleEntry,
} from '../api/client';
import ExercisePicker from './ExercisePicker';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function SchedulePage() {
  const [schedule, setSchedule] = useState<ScheduleEntry[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [pickerDay, setPickerDay] = useState<number | null>(null);
  const [error, setError] = useState('');

  function loadSchedule() {
    listSchedule()
      .then(setSchedule)
      .catch(() => setError('Failed to load schedule'));
  }

  useEffect(() => {
    loadSchedule();
    listExercises()
      .then(setExercises)
      .catch(() => setError('Failed to load exercises'));
  }, []);

  async function handleAdd(day: number, exercise: Exercise) {
    try {
      await createScheduleEntry(day, exercise.id);
      setPickerDay(null);
      loadSchedule();
    } catch {
      setError('Failed to add to schedule');
    }
  }

  async function handleRemove(id: number) {
    try {
      await deleteScheduleEntry(id);
      loadSchedule();
    } catch {
      setError('Failed to remove from schedule');
    }
  }

  async function handleMove(day: number, index: number, direction: -1 | 1) {
    const dayEntries = schedule.filter((entry) => entry.day_of_week === day);
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= dayEntries.length) return;

    const reordered = [...dayEntries];
    [reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]];

    try {
      await Promise.all(reordered.map((entry, i) => updateScheduleEntryPosition(entry.id, i)));
      loadSchedule();
    } catch {
      setError('Failed to reorder');
    }
  }

  if (exercises.length === 0) {
    return (
      <div className="panel">
        <p>Add exercises to the library first, then schedule them here.</p>
      </div>
    );
  }

  return (
    <div className="panel schedule">
      {error && <p className="error">{error}</p>}
      <div className="schedule-grid">
        {DAYS.map((label, day) => {
          const dayEntries = schedule.filter((entry) => entry.day_of_week === day);
          return (
            <div key={day} className="schedule-day">
              <h3>{label}</h3>
              <ul>
                {dayEntries.map((entry, index) => (
                  <li key={entry.id}>
                    {entry.name}
                    <div className="entry-actions">
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => handleMove(day, index, -1)}
                        disabled={index === 0}
                        aria-label="Move up"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => handleMove(day, index, 1)}
                        disabled={index === dayEntries.length - 1}
                        aria-label="Move down"
                      >
                        ↓
                      </button>
                      <button type="button" onClick={() => handleRemove(entry.id)}>
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => setPickerDay(day)}>
                + Add exercise
              </button>
            </div>
          );
        })}
      </div>

      {pickerDay !== null && (
        <ExercisePicker
          exercises={exercises}
          onSelect={(exercise) => handleAdd(pickerDay, exercise)}
          onClose={() => setPickerDay(null)}
        />
      )}
    </div>
  );
}

export default SchedulePage;
