import { useEffect, useState } from 'react';
import axios from 'axios';
import { getMe, type CurrentUser } from '../api/client';
import TodayPage from './TodayPage';
import HistoryPage from './HistoryPage';
import ExerciseLibraryPage from './ExerciseLibraryPage';
import SchedulePage from './SchedulePage';
import FamilyPage from './FamilyPage';
import ProfilePage from './ProfilePage';
import AdminUsersPage from './AdminUsersPage';
import ExportPage from './ExportPage';
import HoldTimer from './HoldTimer';

type View = 'today' | 'history' | 'exercises' | 'schedule' | 'family' | 'profile' | 'admin' | 'export';

const VIEW_TITLES: Record<View, string> = {
  today: 'Today',
  history: 'History',
  exercises: 'Exercises',
  schedule: 'Schedule',
  family: 'Family',
  profile: 'Profile',
  admin: 'Admin',
  export: 'Export data',
};

interface DashboardProps {
  onLogout: () => void;
}

function Dashboard({ onLogout }: DashboardProps) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [view, setView] = useState<View>('today');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    getMe()
      .then(setUser)
      .catch((err) => {
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          onLogout();
        }
      });
  }, [onLogout]);

  function handleNav(next: View) {
    setView(next);
    setMenuOpen(false);
  }

  return (
    <section id="dashboard">
      <header>
        <span className="page-title">{VIEW_TITLES[view]}</span>

        <div className="header-actions">
          <HoldTimer />

          <button type="button" className="hamburger" aria-label="Menu" onClick={() => setMenuOpen((v) => !v)}>
            <span></span>
            <span></span>
            <span></span>
          </button>
        </div>

        {menuOpen && (
          <>
            <div className="menu-backdrop" onClick={() => setMenuOpen(false)} />
            <nav className="menu">
              <button type="button" onClick={() => handleNav('today')} disabled={view === 'today'}>
                Today
              </button>
              <button type="button" onClick={() => handleNav('history')} disabled={view === 'history'}>
                History
              </button>
              <button type="button" onClick={() => handleNav('family')} disabled={view === 'family'}>
                Family
              </button>
              <button type="button" onClick={() => handleNav('schedule')} disabled={view === 'schedule'}>
                Schedule
              </button>
              <button type="button" onClick={() => handleNav('exercises')} disabled={view === 'exercises'}>
                Exercises
              </button>
              <button type="button" onClick={() => handleNav('profile')} disabled={view === 'profile'}>
                Profile
              </button>
              {user?.is_admin && (
                <button type="button" onClick={() => handleNav('admin')} disabled={view === 'admin'}>
                  Admin
                </button>
              )}
              <button type="button" onClick={onLogout}>
                Log out
              </button>
            </nav>
          </>
        )}
      </header>

      {view === 'today' && <TodayPage onUnauthorized={onLogout} />}
      {view === 'history' && <HistoryPage onUnauthorized={onLogout} />}
      {view === 'exercises' && <ExerciseLibraryPage />}
      {view === 'schedule' && <SchedulePage />}
      {view === 'family' && <FamilyPage />}
      {view === 'profile' && user && (
        <ProfilePage
          user={user}
          onUpdated={(displayName, username) => setUser({ ...user, display_name: displayName, username })}
          onExport={() => handleNav('export')}
        />
      )}
      {view === 'admin' && user?.is_admin && <AdminUsersPage />}
      {view === 'export' && <ExportPage onBack={() => handleNav('profile')} />}
    </section>
  );
}

export default Dashboard;
