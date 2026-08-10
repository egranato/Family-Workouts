import { useState, type FormEvent } from 'react';
import { addSet, type SessionDetail } from '../api/client';

interface ExerciseLogProps {
  exercise: SessionDetail['exercises'][number];
  onRemoveExercise: () => void;
  onRemoveSet: (id: number) => void;
  onLogged: () => void;
  lastSummary?: string;
}

function formatCardioSet(s: SessionDetail['exercises'][number]['sets'][number]): string {
  const parts: string[] = [];
  if (s.duration_seconds > 0) {
    const mins = Math.floor(s.duration_seconds / 60);
    const secs = s.duration_seconds % 60;
    parts.push(secs ? `${mins}:${secs.toString().padStart(2, '0')} min` : `${mins} min`);
  }
  if (s.distance > 0) parts.push(`${s.distance} mi`);
  if (s.avg_heart_rate > 0) parts.push(`${s.avg_heart_rate} bpm avg`);
  return parts.join(' · ') || 'No details';
}

function formatStretchSet(s: SessionDetail['exercises'][number]['sets'][number]): string {
  const parts = [`${s.reps} reps`];
  if (s.duration_seconds > 0) parts.push(`${s.duration_seconds}s hold`);
  return parts.join(' · ');
}

function ExerciseLog({ exercise, onRemoveExercise, onRemoveSet, onLogged, lastSummary }: ExerciseLogProps) {
  const isCardio = exercise.exercise_type === 'cardio';
  const isStretch = exercise.exercise_type === 'stretch';
  const [expanded, setExpanded] = useState(exercise.sets.length === 0);
  const [reps, setReps] = useState('');
  const [weight, setWeight] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [durationSecondsInput, setDurationSecondsInput] = useState('');
  const [distance, setDistance] = useState('');
  const [avgHeartRate, setAvgHeartRate] = useState('');
  const [holdSeconds, setHoldSeconds] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const nextSetNumber = exercise.sets.length + 1;

    if (isCardio) {
      const durationSeconds = (Number(durationMinutes) || 0) * 60 + (Number(durationSecondsInput) || 0);
      const distanceNum = Number(distance) || 0;
      const heartRateNum = Number(avgHeartRate) || 0;
      if (!durationSeconds && !distanceNum && !heartRateNum) return;

      setSubmitting(true);
      try {
        await addSet(exercise.id, nextSetNumber, { durationSeconds, distance: distanceNum, avgHeartRate: heartRateNum });
        setDurationMinutes('');
        setDurationSecondsInput('');
        setDistance('');
        setAvgHeartRate('');
        onLogged();
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (isStretch) {
      const repsNum = Number(reps);
      if (!repsNum) return;
      setSubmitting(true);
      try {
        await addSet(exercise.id, nextSetNumber, { reps: repsNum, durationSeconds: Number(holdSeconds) || 0 });
        setReps('');
        setHoldSeconds('');
        onLogged();
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const repsNum = Number(reps);
    if (!repsNum) return;
    setSubmitting(true);
    try {
      await addSet(exercise.id, nextSetNumber, { reps: repsNum, weight: Number(weight) || 0 });
      setReps('');
      onLogged();
    } finally {
      setSubmitting(false);
    }
  }

  const lastSet = exercise.sets[exercise.sets.length - 1];
  const summary =
    exercise.sets.length === 0
      ? 'Nothing logged'
      : isCardio
        ? `${exercise.sets.length} logged · last ${formatCardioSet(lastSet)}`
        : isStretch
          ? `${exercise.sets.length} set${exercise.sets.length > 1 ? 's' : ''} · last ${formatStretchSet(lastSet)}`
          : `${exercise.sets.length} set${exercise.sets.length > 1 ? 's' : ''} · last ${lastSet.reps} reps @ ${lastSet.weight} lbs`;

  return (
    <div className="exercise-log">
      <button type="button" className="exercise-toggle" onClick={() => setExpanded((v) => !v)}>
        <span className="exercise-name">{exercise.name}</span>
        <span className="exercise-summary">{summary}</span>
      </button>

      {expanded && (
        <>
          {lastSummary && <p className="last-performance">Last time: {lastSummary}</p>}

          {exercise.sets.length > 0 && (
            <ul className="sets-list">
              {exercise.sets.map((s) => (
                <li key={s.id}>
                  {isCardio
                    ? formatCardioSet(s)
                    : isStretch
                      ? `Set ${s.set_number}: ${formatStretchSet(s)}`
                      : `Set ${s.set_number}: ${s.reps} reps @ ${s.weight} lbs`}
                  <button type="button" onClick={() => onRemoveSet(s.id)}>
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleSubmit} className="set-form">
            {isCardio ? (
              <>
                <input
                  type="number"
                  placeholder="Minutes"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  min={0}
                />
                <input
                  type="number"
                  placeholder="Seconds"
                  value={durationSecondsInput}
                  onChange={(e) => setDurationSecondsInput(e.target.value)}
                  min={0}
                  max={59}
                />
                <input
                  type="number"
                  placeholder="Distance (mi)"
                  value={distance}
                  onChange={(e) => setDistance(e.target.value)}
                  step="0.01"
                  min={0}
                />
                <input
                  type="number"
                  placeholder="Avg heart rate (bpm)"
                  value={avgHeartRate}
                  onChange={(e) => setAvgHeartRate(e.target.value)}
                  min={0}
                />
              </>
            ) : isStretch ? (
              <>
                <input type="number" placeholder="Reps" value={reps} onChange={(e) => setReps(e.target.value)} required min={1} />
                <input
                  type="number"
                  placeholder="Hold time (sec, optional)"
                  value={holdSeconds}
                  onChange={(e) => setHoldSeconds(e.target.value)}
                  min={0}
                />
              </>
            ) : (
              <>
                <input type="number" placeholder="Reps" value={reps} onChange={(e) => setReps(e.target.value)} required min={1} />
                <input type="number" placeholder="Weight" value={weight} onChange={(e) => setWeight(e.target.value)} step="0.5" />
              </>
            )}
            <button type="submit" disabled={submitting}>
              Log {isCardio ? 'entry' : 'set'}
            </button>
          </form>

          <button type="button" className="remove-exercise" onClick={onRemoveExercise}>
            Remove exercise
          </button>
        </>
      )}
    </div>
  );
}

export default ExerciseLog;
