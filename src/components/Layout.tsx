import React, {useState} from 'react';
import {Link, NavLink, Outlet, useLocation} from 'react-router-dom';
import {
  BookOpen,
  Bot,
  Calculator,
  CalendarClock,
  Download,
  LayoutDashboard,
  Menu,
  Moon,
  RotateCcw,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import {useAttendance} from '../context/AttendanceContext';
import {useTheme} from '../context/ThemeContext';
import {useToast} from '../context/ToastContext';
import {exportAttendancePdfReport} from '../utils/pdfReport';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/calculator': 'Attendance Calculator',
  '/subjects': 'Subject-Wise Tracker',
  '/predictions': 'Attendance Predictions',
  '/history': 'Attendance History',
  '/assistant': 'AttendAI Assistant',
};

export function Layout() {
  const {profile, overall, subjects, history, resetWorkspaceData} = useAttendance();
  const {theme, toggleTheme} = useTheme();
  const {pushToast} = useToast();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentTitle = ROUTE_TITLES[location.pathname] || 'Dashboard';

  const navItems = [
    {to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true},
    {to: '/calculator', label: 'Calculator', icon: Calculator, end: false},
    {to: '/subjects', label: 'Subjects', icon: BookOpen, end: false},
    {to: '/predictions', label: 'Predictions', icon: TrendingUp, end: false},
    {to: '/history', label: 'History', icon: CalendarClock, end: false},
    {to: '/assistant', label: 'AttendAI Chat', icon: Bot, end: false},
  ];

  const handleDownloadPdf = () => {
    try {
      exportAttendancePdfReport({profile, overall, subjects, history});
      pushToast('success', 'PDF Downloaded', `Saved AttendAI report for ${profile.studentName}.`);
    } catch (err) {
      pushToast(
        'error',
        'Export Failed',
        err instanceof Error ? err.message : 'Unable to generate PDF report.',
      );
    }
  };

  const handleRestoreDemo = async () => {
    await resetWorkspaceData('starter');
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 w-64">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent whitespace-nowrap shrink-0"
        >
          AttendAI
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({isActive}) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <div className="text-xs space-y-0.5">
          <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
            {profile.studentName}
          </p>
          <p className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Target: {profile.defaultTargetPct}% · {subjects.length} subjects
          </p>
        </div>

        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Privacy-first storage: data saves locally in your workspace database without third-party tracking.
        </p>

        <button
          onClick={handleRestoreDemo}
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Restore Sample Data</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0">{SidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 sm:px-6 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
                AttendAI
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            <button
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white text-xs font-medium shadow-sm transition-all whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
