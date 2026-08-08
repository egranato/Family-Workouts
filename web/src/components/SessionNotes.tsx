import { useEffect, useState, type FormEvent } from 'react';

interface SessionNotesProps {
  notes: string;
  onSave: (notes: string) => Promise<void>;
}

function SessionNotes({ notes, onSave }: SessionNotesProps) {
  const [value, setValue] = useState(notes);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setValue(notes);
  }, [notes]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(value);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="session-notes" onSubmit={handleSubmit}>
      <label>
        Notes
        <textarea value={value} onChange={(e) => setValue(e.target.value)} rows={2} />
      </label>
      <button type="submit" disabled={saving || value === notes}>
        {saving ? 'Saving…' : 'Save notes'}
      </button>
    </form>
  );
}

export default SessionNotes;
