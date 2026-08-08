import { useEffect, useState, type FormEvent } from 'react';
import { createUser, listUsers, type UserSummary } from '../api/client';

function AdminUsersPage() {
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<{ username: string; password: string } | null>(null);

  function loadUsers() {
    listUsers()
      .then(setUsers)
      .catch(() => setError('Failed to load users'));
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setCreated(null);
    try {
      const result = await createUser(username, isAdmin, displayName);
      setCreated({ username: result.username, password: result.password });
      setUsername('');
      setDisplayName('');
      setIsAdmin(false);
      loadUsers();
    } catch {
      setError('Failed to create user — username may already be taken');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="panel">
      <form onSubmit={handleSubmit}>
        <h2>Invite a new user</h2>
        <label>
          Username
          <input value={username} onChange={(e) => setUsername(e.target.value)} required />
        </label>
        <label>
          Display name
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder={username} />
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={isAdmin} onChange={(e) => setIsAdmin(e.target.checked)} />
          Admin
        </label>
        <button type="submit" disabled={submitting || !username}>
          {submitting ? 'Creating…' : 'Create user'}
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      {created && (
        <p className="notice">
          Created <strong>{created.username}</strong> — temporary password: <code>{created.password}</code>
          <br />
          Share this with them now; it won't be shown again.
        </p>
      )}

      <h2>Users</h2>
      <ul>
        {users.map((u) => (
          <li key={u.id}>
            {u.display_name || u.username} ({u.username}){u.is_admin ? ' — admin' : ''}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default AdminUsersPage;
