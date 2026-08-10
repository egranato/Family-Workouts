import { useState, type FormEvent } from 'react';
import { changePassword, updateProfile, type CurrentUser } from '../api/client';

interface ProfilePageProps {
  user: CurrentUser;
  onUpdated: (displayName: string, username: string) => void;
  onExport: () => void;
}

function ProfilePage({ user, onUpdated, onExport }: ProfilePageProps) {
  const [displayName, setDisplayName] = useState(user.display_name);
  const [username, setUsername] = useState(user.username);
  const [profileStatus, setProfileStatus] = useState('');
  const [profileSubmitting, setProfileSubmitting] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState('');
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);

  async function handleProfileSubmit(e: FormEvent) {
    e.preventDefault();
    setProfileSubmitting(true);
    setProfileStatus('');
    try {
      const saved = await updateProfile(displayName, username);
      onUpdated(saved.display_name, saved.username);
      setProfileStatus('Saved.');
    } catch {
      setProfileStatus('Failed to save — username may already be taken.');
    } finally {
      setProfileSubmitting(false);
    }
  }

  async function handlePasswordSubmit(e: FormEvent) {
    e.preventDefault();
    setPasswordSubmitting(true);
    setPasswordStatus('');
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setPasswordStatus('Password changed.');
    } catch {
      setPasswordStatus('Failed to change password — check your current password.');
    } finally {
      setPasswordSubmitting(false);
    }
  }

  return (
    <div className="panel">
      <div className="profile-export">
        <h2>Export data</h2>
        <button type="button" onClick={onExport}>
          View and export CSVs
        </button>
      </div>

      <form onSubmit={handleProfileSubmit}>
        <h2>Info</h2>
        <label>
          Display name
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
        </label>
        <label>
          Username
          <input value={username} onChange={(e) => setUsername(e.target.value)} required />
        </label>
        <button type="submit" disabled={profileSubmitting}>
          {profileSubmitting ? 'Saving…' : 'Save'}
        </button>
        {profileStatus && <p>{profileStatus}</p>}
      </form>

      <form onSubmit={handlePasswordSubmit}>
        <h2>Change password</h2>
        <label>
          Current password
          <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
        </label>
        <label>
          New password
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={8}
          />
        </label>
        <button type="submit" disabled={passwordSubmitting}>
          {passwordSubmitting ? 'Saving…' : 'Change password'}
        </button>
        {passwordStatus && <p>{passwordStatus}</p>}
      </form>
    </div>
  );
}

export default ProfilePage;
