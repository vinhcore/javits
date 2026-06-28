import { useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/shared/lib/auth-store';
import { api, ApiError } from '@/shared/lib/api';
import { cn } from '@/shared/lib/cn';
import { ChatBox } from '@/shared/ui/ChatBox';
import { Javits3DAvatar } from '@/shared/ui/Javits3DAvatar';
import { useJavitsStore } from '@/shared/lib/javits-store';

/**
 * Editorial app shell — masthead + asymmetric two-column body.
 *
 * Layout (desktop ≥1024px):
 *   ┌───────────────────────────────────────────────┐
 *   │  masthead: brand · nav · user                 │
 *   ├──────────────┬────────────────────────────────┤
 *   │              │                                │
 *   │   content    │   marginalia gutter (200-240px)│
 *   │   ~720-820px │   (sidenotes, AI hints)        │
 *   │              │                                │
 *   └──────────────┴────────────────────────────────┘
 *
 * Mobile: single column, marginalia inlines as italic blockquote.
 */

const navItems = [
  { to: '/dashboard', label: 'Today', section: 'i' },
  { to: '/experts', label: 'Departments', section: 'ii' },
  { to: '/expenses', label: 'Ledger', section: 'iii' },
  { to: '/reminders', label: 'Reminders', section: 'iv' },
  { to: '/settings', label: 'Settings', section: 'v' },
  // Future:
  // { to: '/habits',   label: 'Habits',    section: 'iv' },
  // { to: '/projects', label: 'Projects',  section: 'v'  },
  // { to: '/notes',    label: 'Notes',     section: 'vi' },
  // { to: '/graph',    label: 'Graph',     section: 'vii'},
] as const;

export function AppShell() {
  const user = useAuthStore((s) => s.user);
  const refresh = useAuthStore((s) => s.refresh);
  const clear = useAuthStore((s) => s.clear);
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const isThinking = useJavitsStore((s) => s.isThinking);
  
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [newMessages, setNewMessages] = useState(1); // Mặc định báo 1 tin nhắn mới để test badge
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Determine expertType, title, and placeholder based on pathname
  let expertType: 'MONEY' | 'GOAL_HABIT' | 'PM' | 'CONCIERGE' | undefined = undefined;
  let chatTitle = 'Javits Assistant';
  let chatPlaceholder = 'Hỏi bất cứ điều gì...';

  if (location.pathname === '/expenses' || location.pathname === '/experts/money') {
    expertType = 'MONEY';
    chatTitle = 'Money Agent';
    chatPlaceholder = 'Hỏi Trưởng phòng Tài chính...';
  } else if (location.pathname === '/experts/pm') {
    expertType = 'PM';
    chatTitle = 'PM Expert';
    chatPlaceholder = 'Hỏi Trưởng phòng Dự án...';
  } else if (location.pathname === '/experts/goal-habit') {
    expertType = 'GOAL_HABIT';
    chatTitle = 'Goal & Habit Coach';
    chatPlaceholder = 'Hỏi Trợ lý Mục tiêu & Thói quen...';
  } else if (location.pathname === '/experts/concierge') {
    expertType = 'CONCIERGE';
    chatTitle = 'Concierge Expert';
    chatPlaceholder = 'Hỏi Trợ lý Concierge...';
  }

  async function handleSignOut() {
    try {
      await api.post('/api/v1/auth/logout', { refresh }, { skipAuth: true });
    } catch (e) {
      if (!(e instanceof ApiError)) console.error(e);
    } finally {
      clear();
      navigate('/login', { replace: true });
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* === Masthead === */}
      <header className="border-b border-[oklch(1_0_0_/_0.06)] bg-[oklch(0.130_0.018_265/0.65)] backdrop-blur-md sticky top-0 z-20">
        <div className="mx-auto max-w-[1200px] px-6 lg:px-10 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {/* Hamburger Button (Mobile Only) */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="md:hidden p-1 text-ink-soft hover:text-ink transition-colors"
              aria-label="Open menu"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            {/* Brand: gradient mark + name */}
            <NavLink
              to="/"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center gap-2.5 font-display font-semibold text-[1.05rem] tracking-tight text-ink"
            >
              <span className="block h-2.5 w-2.5 rounded-full gradient-arc shadow-[0_0_12px_oklch(0.820_0.150_210/0.7)]" />
              javits<span className="gradient-text">.07</span>
            </NavLink>
          </div>

          {/* Nav: clean labels, cyan underline on active (Desktop) */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/dashboard'}
                className={({ isActive }) =>
                  cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-sm)] font-sans text-[0.88rem]',
                    'transition-colors duration-150',
                    isActive ? 'text-ink bg-[oklch(1_0_0_/_0.05)]' : 'text-ink-soft hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'font-mono text-[0.62rem] uppercase tracking-[0.18em]',
                        isActive ? 'text-vermilion' : 'text-ink-faint',
                      )}
                    >
                      {item.section}
                    </span>
                    <span>{t(`nav.${item.label.toLowerCase()}`, item.label)}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* User chip, Language & Chat */}
          <div className="flex items-center gap-6">
            {/* Language Switch */}
            <button
              type="button"
              onClick={() => i18n.changeLanguage(i18n.language === 'vi' ? 'en' : 'vi')}
              className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-ink-soft hover:text-ink transition-colors"
              title={t('nav.switchLanguage', 'Switch Language')}
            >
              {i18n.language === 'vi' ? 'EN' : 'VI'}
            </button>

            {/* Global Chat Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsChatOpen(!isChatOpen);
                  setNewMessages(0);
                }}
                className={cn(
                  "p-2 rounded-full transition-all duration-300",
                  isChatOpen ? "bg-vermilion text-paper" : "bg-paper-3 text-ink-soft hover:text-ink"
                )}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {newMessages > 0 && !isChatOpen && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-vermilion text-paper text-[0.6rem] font-bold flex items-center justify-center rounded-full border-2 border-paper">
                    {newMessages}
                  </span>
                )}
              </button>

              {/* Floating Chat Dialog */}
              {isChatOpen && (
                <div className="fixed top-20 right-6 lg:right-10 w-[380px] z-50 animate-in fade-in slide-in-from-top-4 duration-300">
                  <ChatBox 
                    key={expertType || 'default'}
                    className="shadow-2xl !h-[600px] border-ink/10" 
                    title={chatTitle}
                    placeholder={chatPlaceholder}
                    expertType={expertType}
                  />
                  <button 
                    onClick={() => setIsChatOpen(false)}
                    className="absolute top-4 right-4 text-ink-faint hover:text-ink z-[60]"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-4 border-l border-ink/5 pl-6">
              <span className="hidden sm:inline font-mono text-[0.74rem] text-ink-soft">
                {user?.name ?? user?.email}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-ink-soft hover:text-vermilion transition-colors"
              >
                {t('nav.signOut', 'sign out')}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* === Mobile Sidebar Overlay === */}
      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-ink/30 backdrop-blur-sm transition-opacity" 
            onClick={() => setIsMobileMenuOpen(false)}
          />
          {/* Sidebar */}
          <div className="relative flex w-64 max-w-sm flex-col bg-paper shadow-2xl animate-in slide-in-from-left duration-300">
            <div className="flex items-center justify-between px-6 h-16 border-b border-ink/5">
              <span className="font-display font-semibold text-[1.05rem] tracking-tight text-ink">
                Menu
              </span>
              <button 
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-ink-soft hover:text-vermilion transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <nav className="flex-1 overflow-y-auto px-4 py-6 space-y-2">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/dashboard'}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 px-4 py-3 rounded-xl font-sans text-sm transition-colors',
                      isActive ? 'text-ink bg-ink/5 font-medium' : 'text-ink-soft hover:text-ink hover:bg-ink/5'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className={cn("font-mono text-xs uppercase w-6", isActive ? "text-vermilion" : "text-ink-faint")}>
                        {item.section}
                      </span>
                      <span>{t(`nav.${item.label.toLowerCase()}`, item.label)}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
            
            <div className="p-6 border-t border-ink/5">
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  handleSignOut();
                }}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-vermilion/10 text-vermilion font-mono text-xs uppercase tracking-widest hover:bg-vermilion/20 transition-colors"
              >
                {t('nav.signOut', 'Sign out')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === Body grid === */}
      <main className="flex-1 mx-auto w-full max-w-[1200px] px-6 lg:px-10 py-12 lg:py-16">
        <div className="grid grid-cols-12 gap-8 lg:gap-12">
          <div className="col-span-12 lg:col-span-9 space-y-12 ink-rise">
            <Outlet />
          </div>
          {/* Marginalia gutter — populated by pages via portal in future.
              Empty for now keeps the visual rhythm. */}
          <div id="marginalia-slot" className="hidden lg:block lg:col-span-3 pt-1 space-y-6">
            <div className="sticky top-24 space-y-6">
              <Javits3DAvatar isThinking={isThinking} />
            </div>
          </div>
        </div>
      </main>

      {/* === Footer === */}
      <footer className="border-t border-[oklch(1_0_0_/_0.06)] mt-12">
        <div className="mx-auto max-w-[1200px] px-6 lg:px-10 py-6 flex items-center justify-between text-[0.72rem] font-mono uppercase tracking-[0.18em] text-ink-faint">
          <span className="inline-flex items-center gap-2">
            <span className="pulse-dot" /> system online
          </span>
          <span>v0.1 · {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
}
