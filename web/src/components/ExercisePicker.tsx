import { useState } from 'react';
import type { Exercise } from '../api/client';

interface ExercisePickerProps {
  exercises: Exercise[];
  onSelect: (exercise: Exercise) => void;
  onClose: () => void;
}

function ExercisePicker({ exercises, onSelect, onClose }: ExercisePickerProps) {
  const [query, setQuery] = useState('');

  const filtered = exercises.filter((ex) => ex.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search exercises…"
          />
          <button type="button" onClick={onClose}>
            Close
          </button>
        </div>
        <ul className="modal-list">
          {filtered.length === 0 ? (
            <li className="modal-empty">No exercises match.</li>
          ) : (
            filtered.map((ex) => (
              <li key={ex.id}>
                <button type="button" className="modal-option" onClick={() => onSelect(ex)}>
                  {ex.name}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}

export default ExercisePicker;
