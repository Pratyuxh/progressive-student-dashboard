import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout({ mentor }) {
  const { user, logout } = useAuth();

  const linkClass = ({ isActive }) =>
    [
      'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
      isActive ? 'bg-indigo-500/20 text-indigo-200' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100',
    ].join(' ');

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-950 to-indigo-950/40">
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-lg font-display font-bold text-white shadow-lg shadow-indigo-900/40">
              P
            </div>
            <div>
              <p className="font-display text-lg font-semibold tracking-tight text-white">
                Progressive Dashboard
              </p>
              <p className="text-xs text-slate-500">
                {mentor ? 'Mentor workspace' : 'Your learning snapshot'}
              </p>
            </div>
          </div>
          <nav className="flex flex-wrap items-center gap-2">
            {!mentor && (
              <NavLink to="/" className={linkClass} end>
                Dashboard
              </NavLink>
            )}
            {mentor && (
              <NavLink to="/mentor" className={linkClass} end>
                Mentor overview
              </NavLink>
            )}
          </nav>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-400 sm:inline">
              <span className="text-slate-500">Signed in as</span>{' '}
              <span className="font-medium text-slate-200">{user?.displayName}</span>
              <span className="ml-2 rounded-full bg-slate-800 px-2 py-0.5 text-xs capitalize text-indigo-300">
                {user?.role}
              </span>
            </span>
            <button
              type="button"
              onClick={() => logout()}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-200 hover:border-slate-600 hover:bg-slate-800"
            >
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
