import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import { AppShell } from '@/shared/layout/AppShell';
import { useAuthStore } from '@/shared/lib/auth-store';
import { LoginPage } from '@/features/auth/LoginPage';
import { SignupPage } from '@/features/auth/SignupPage';
import { AuthCallbackPage } from '@/features/auth/AuthCallbackPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ExpensesPage } from '@/features/expenses/ExpensesPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { ExpertsLobbyPage } from '@/features/experts/ExpertsLobbyPage';
import { MoneyExpertPage } from '@/features/experts/MoneyExpertPage';
import { GoalHabitExpertPage } from '@/features/experts/GoalHabitExpertPage';
import { PmExpertPage } from '@/features/experts/PmExpertPage';
import { ConciergeExpertPage } from '@/features/experts/ConciergeExpertPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { ExpenseReceiptMiniPage } from '@/pages/ExpenseReceiptMiniPage';
import { GoalChecklistMiniPage } from '@/pages/GoalChecklistMiniPage';
import { ReminderFormMiniPage } from '@/pages/ReminderFormMiniPage';
import { RemindersPage } from '@/features/reminders/RemindersPage';
import { LandingPage } from '@/pages/LandingPage';
import { HomePage } from '@/pages/HomePage';

function RequireAuth() {
  const isAuthed = useAuthStore((s) => Boolean(s.access));
  return isAuthed ? <Outlet /> : <Navigate to="/login" replace />;
}

function RedirectIfAuthed({ children }: { children: React.ReactNode }) {
  const isAuthed = useAuthStore((s) => Boolean(s.access));
  return isAuthed ? <Navigate to="/dashboard" replace /> : <>{children}</>;
}

export const router: ReturnType<typeof createBrowserRouter> = createBrowserRouter([
  {
    path: '/',
    element: (
      <RedirectIfAuthed>
        <HomePage />
      </RedirectIfAuthed>
    ),
  },
  {
    path: '/login',
    element: (
      <RedirectIfAuthed>
        <LoginPage />
      </RedirectIfAuthed>
    ),
  },
  {
    path: '/signup',
    element: (
      <RedirectIfAuthed>
        <SignupPage />
      </RedirectIfAuthed>
    ),
  },
  {
    path: '/auth/callback',
    element: <AuthCallbackPage />,
  },
  {
    path: '/mini/expense-receipt',
    element: <ExpenseReceiptMiniPage />,
  },
  {
    path: '/mini/goal-checklist',
    element: <GoalChecklistMiniPage />,
  },
  {
    path: '/mini/reminder-form',
    element: <ReminderFormMiniPage />,
  },
  {
    path: '/landing',
    element: <LandingPage />,
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/dashboard', element: <DashboardPage /> },
          { path: '/expenses', element: <ExpensesPage /> },
          { path: '/reminders', element: <RemindersPage /> },
          { path: '/experts', element: <ExpertsLobbyPage /> },
          { path: '/experts/money', element: <MoneyExpertPage /> },
          { path: '/experts/goal-habit', element: <GoalHabitExpertPage /> },
          { path: '/experts/pm', element: <PmExpertPage /> },
          { path: '/experts/concierge', element: <ConciergeExpertPage /> },
          { path: '/settings', element: <SettingsPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
