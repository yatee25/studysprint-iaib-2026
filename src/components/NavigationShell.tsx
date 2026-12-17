import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Bot,
  History,
  LayoutDashboard,
  Library,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  RefreshCw,
  Settings,
  Timer,
  Trophy,
  X,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { PageId } from '../types/study';
import { LiquidBackdrop } from './LiquidBackdrop';

interface NavItem {
  id: PageId;
  index: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRIMARY_NAV: NavItem[] = [
  { id: 'dashboard', index: '01', label: 'Overview', shortLabel: 'Overview', icon: LayoutDashboard },
  { id: 'focus', index: '02', label: 'Focus Space', shortLabel: 'Focus', icon: Timer },
  { id: 'revision', index: '03', label: 'Revision', shortLabel: 'Revision', icon: RefreshCw },
  { id: 'library', index: '04', label: 'AI Study Library', shortLabel: 'Library', icon: Library },
  { id: 'log', index: '05', label: 'Log Session', shortLabel: 'Log', icon: PlusCircle },
  { id: 'analytics', index: '06', label: 'Analytics', shortLabel: 'Analytics', icon: BarChart3 },
  { id: 'history', index: '07', label: 'Session History', shortLabel: 'History', icon: History },
];

const SECONDARY_NAV: NavItem[] = [
  { id: 'journal', index: '08', label: 'Study Journal', shortLabel: 'Journal', icon: BookOpen },
  { id: 'quests', index: '09', label: 'Goals & Quests', shortLabel: 'Quests', icon: Trophy },
  { id: 'assistant', index: '10', label: 'Sprint AI', shortLabel: 'Sprint AI', icon: Bot },
  { id: 'settings', index: '11', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

export function NavigationShell({ children }: { children: React.ReactNode }) {
  const {
    currentPage,
    navigate,
    assistantOpen,
    setAssistantOpen,
    toastMessage,
    dismissToast,
    hasDemoData,
    clearDemoDataset,
  } = useStudy();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  const handleSelectPage = (page: PageId) => {
    navigate(page);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#0B0A12] text-[#F5F1E8] relative">
      {/* Scroll-Driven Atmospheric Liquid Light Backdrop */}
      <LiquidBackdrop />

      {/* Desktop Floating Liquid-Glass Sidebar */}
      <aside
        aria-label="Primary Workspace Navigation"
        data-testid="desktop-sidebar"
        className={`hidden lg:flex fixed top-5 left-5 z-30 h-[calc(100dvh-2.5rem)] max-h-[calc(100dvh-2.5rem)] flex-col rounded-[26px] liquid-glass-strong transition-[width] duration-200 overflow-hidden ${
          collapsed ? 'w-[76px]' : 'w-[266px]'
        }`}
      >
        {/* Fixed Editorial Wordmark Header */}
        <div className="shrink-0 px-3.5 pt-3.5">
          <div className="flex items-center justify-between gap-2 px-1 py-2 border-b border-[#C8B6FF]/14">
            <button
              type="button"
              onClick={() => handleSelectPage('landing')}
              className="flex items-center gap-2 min-w-0 text-left rounded-xl focus-visible:outline-2 focus-visible:outline-[#FF7A3D]"
              aria-label="StudySprint Landing Page"
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-display text-xs font-extrabold text-[#0B0A12] shadow-md"
                style={{
                  background: 'linear-gradient(135deg, #FF7A3D 0%, #FF5470 100%)',
                }}
              >
                S.
              </span>
              {!collapsed && (
                <span className="font-display text-[11px] font-extrabold tracking-[0.02em] text-[#F5F1E8] whitespace-nowrap">
                  STUDYSPRINT.
                </span>
              )}
            </button>
            {!collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[#C8B6FF]/75 hover:bg-white/10 hover:text-[#F5F1E8] transition-colors"
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
          </div>

          {collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="mx-auto mt-2.5 mb-1 flex h-8 w-8 items-center justify-center rounded-xl text-[#C8B6FF]/70 hover:bg-white/8 hover:text-[#F5F1E8] transition-colors"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Independently Scrollable Navigation Region */}
        <div
          data-testid="sidebar-nav-scroll"
          tabIndex={0}
          aria-label="Sidebar navigation list"
          onKeyDown={(e) => {
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
            const buttons = Array.from(
              e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
            );
            if (buttons.length === 0) return;
            const currentIdx = buttons.indexOf(document.activeElement as HTMLButtonElement);
            const nextIdx =
              e.key === 'ArrowDown'
                ? currentIdx < 0
                  ? 0
                  : Math.min(buttons.length - 1, currentIdx + 1)
                : currentIdx <= 0
                  ? 0
                  : currentIdx - 1;
            e.preventDefault();
            buttons[nextIdx].focus();
            buttons[nextIdx].scrollIntoView({ block: 'nearest' });
          }}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y sidebar-scroll scroll-py-2 px-3.5 py-3 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C8B6FF]/40"
        >
          {/* Core Navigation Index */}
          <nav className="flex flex-col gap-0.5" aria-label="Core pages">
            {!collapsed && (
              <span className="px-3 pb-1 font-mono text-[10px] tracking-[0.16em] text-[#C8B6FF]/50 uppercase">
                Observatory
              </span>
            )}
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectPage(item.id)}
                  onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest' })}
                  aria-current={active ? 'page' : undefined}
                  aria-label={item.label}
                  title={collapsed ? item.label : undefined}
                  className={`group flex min-h-[38px] shrink-0 items-center gap-3 rounded-2xl px-3 py-1.5 text-sm transition-all duration-150 whitespace-nowrap ${
                    collapsed ? 'justify-center px-0' : ''
                  } ${
                    active
                      ? 'text-[#0B0A12] font-bold shadow-lg'
                      : 'text-[#F5F1E8]/78 hover:bg-white/[0.06] hover:text-[#F5F1E8]'
                  }`}
                  style={
                    active
                      ? {
                          background:
                            'linear-gradient(115deg, #FF7A3D 0%, #FF5470 100%)',
                          boxShadow:
                            'inset 0 1px 0 rgba(255,255,255,0.4), 0 8px 20px -8px rgba(255,84,112,0.6)',
                        }
                      : undefined
                  }
                >
                  {!collapsed && (
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        active ? 'text-[#0B0A12]/70' : 'text-[#C8B6FF]/45 group-hover:text-[#FF7A3D]'
                      }`}
                    >
                      {item.index}
                    </span>
                  )}
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>

          {/* Secondary / Bonus Index */}
          <nav className="mt-3.5 flex flex-col gap-0.5 pt-3 border-t border-[#C8B6FF]/12" aria-label="Extensions and settings">
            {!collapsed && (
              <span className="px-3 pb-1 font-mono text-[10px] tracking-[0.16em] text-[#C8B6FF]/50 uppercase">
                Studio &amp; System
              </span>
            )}
            {SECONDARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectPage(item.id)}
                  onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest' })}
                  aria-current={active ? 'page' : undefined}
                  aria-label={item.label}
                  title={collapsed ? item.label : undefined}
                  className={`group flex min-h-[38px] shrink-0 items-center gap-3 rounded-2xl px-3 py-1.5 text-sm transition-all duration-150 whitespace-nowrap ${
                    collapsed ? 'justify-center px-0' : ''
                  } ${
                    active
                      ? 'text-[#0B0A12] font-bold shadow-lg'
                      : 'text-[#F5F1E8]/75 hover:bg-white/[0.06] hover:text-[#F5F1E8]'
                  }`}
                  style={
                    active
                      ? {
                          background:
                            'linear-gradient(115deg, #C8B6FF 0%, #8B5CF6 100%)',
                          boxShadow:
                            'inset 0 1px 0 rgba(255,255,255,0.45), 0 8px 20px -8px rgba(139,92,246,0.55)',
                        }
                      : undefined
                  }
                >
                  {!collapsed && (
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        active ? 'text-[#0B0A12]/70' : 'text-[#C8B6FF]/45 group-hover:text-[#C8B6FF]'
                      }`}
                    >
                      {item.index}
                    </span>
                  )}
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Fixed Quiet Local-First Footer */}
        {!collapsed && (
          <div
            data-testid="sidebar-footer"
            className="shrink-0 px-5 py-3.5 border-t border-[#C8B6FF]/12 flex items-center justify-between text-[10px] font-mono tracking-wider text-[#C8B6FF]/55 uppercase"
          >
            <span>Local Storage</span>
            <span className="text-[#D8F078]">Private</span>
          </div>
        )}
      </aside>

      {/* Mobile Compact Top Header (56px, well within 15% mobile sticky cap) */}
      <header className="lg:hidden sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#C8B6FF]/15 bg-[#0B0A12]/90 px-4 backdrop-blur-md">
        <button
          type="button"
          onClick={() => handleSelectPage('landing')}
          className="font-display text-sm font-extrabold tracking-[0.04em] text-[#F5F1E8] whitespace-nowrap shrink-0"
        >
          STUDYSPRINT.
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleSelectPage('log')}
            className="liquid-btn min-h-[36px] rounded-xl px-3.5 py-1.5 font-mono text-xs font-bold whitespace-nowrap shrink-0"
          >
            Log Session
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C8B6FF]/20 text-[#F5F1E8] hover:bg-white/8"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Full Liquid-Glass Drawer */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-x-0 top-14 bottom-0 z-40 flex flex-col overflow-hidden bg-[#0B0A12]/95 backdrop-blur-lg"
          role="dialog"
          aria-label="Mobile Navigation"
          data-testid="mobile-nav-drawer"
        >
          <div
            data-testid="mobile-nav-scroll"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y sidebar-scroll p-5 pb-8"
          >
            <nav className="flex flex-col gap-2">
              {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => {
                const Icon = item.icon;
                const active = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectPage(item.id)}
                    onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest' })}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[50px] shrink-0 items-center gap-4 rounded-2xl px-4 py-3 text-base transition-colors ${
                      active
                        ? 'bg-[#FF7A3D] text-[#0B0A12] font-bold'
                        : 'liquid-glass text-[#F5F1E8]/88'
                    }`}
                  >
                    <span className="font-mono text-xs opacity-65">{item.index}</span>
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="font-display font-bold">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="shrink-0 px-5 py-3.5 border-t border-[#C8B6FF]/12 flex items-center justify-between text-[10px] font-mono tracking-wider text-[#C8B6FF]/55 uppercase">
            <span>Local Storage</span>
            <span className="text-[#D8F078]">Private</span>
          </div>
        </div>
      )}

      {/* Main Content Canvas */}
      <div
        className={`relative z-10 min-h-screen transition-[padding] duration-200 pb-24 lg:pb-24 ${
          collapsed ? 'lg:pl-[112px]' : 'lg:pl-[306px]'
        }`}
      >
        <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8 pt-6 lg:pt-8">
          {/* Transparent Demo Data Notice Banner */}
          {hasDemoData && (
            <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C8B6FF]/35 bg-[#8B5CF6]/12 px-5 py-3.5 text-xs sm:text-sm text-[#F5F1E8] backdrop-blur-md">
              <p className="text-[#F5F1E8]/92">
                <span className="font-mono font-semibold text-[#C8B6FF] uppercase tracking-wider mr-2">
                  Demo Dataset Active
                </span>
                Sample records are clearly tagged for exploration.
              </p>
              <button
                type="button"
                onClick={clearDemoDataset}
                className="min-h-[34px] rounded-xl border border-[#C8B6FF]/45 px-3.5 py-1 font-mono text-xs font-semibold text-[#C8B6FF] hover:bg-[#C8B6FF]/15 transition-colors whitespace-nowrap shrink-0"
              >
                Remove Demo Data
              </button>
            </div>
          )}

          <main id="main-content">{children}</main>
        </div>
      </div>

      {/* Mobile Compact Bottom Tab Bar (54px height) */}
      <nav
        aria-label="Quick Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 border-t border-[#C8B6FF]/16 bg-[#0B0A12]/94 backdrop-blur-md"
      >
        {[
          PRIMARY_NAV[0],
          PRIMARY_NAV[1],
          PRIMARY_NAV[2],
          PRIMARY_NAV[3],
          SECONDARY_NAV[2],
        ].map((item) => {
          const Icon = item.icon;
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectPage(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 font-mono text-[10px] transition-colors ${
                active ? 'text-[#FF7A3D] font-semibold' : 'text-[#C8B6FF]/65 hover:text-[#F5F1E8]'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" />
              <span className="truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Floating Liquid-Glass SPRINT AI Entry Point (Desktop) */}
      {currentPage !== 'assistant' && !assistantOpen && (
        <button
          type="button"
          onClick={() => setAssistantOpen(!assistantOpen)}
          aria-label="Toggle SPRINT AI Assistant"
          aria-expanded={assistantOpen}
          className="hidden lg:flex fixed bottom-6 right-6 z-40 min-h-[48px] items-center gap-3 rounded-full liquid-glass-strong px-5 py-2.5 font-mono text-xs font-semibold tracking-wider text-[#F5F1E8] transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#C8B6FF]/60 whitespace-nowrap uppercase"
        >
          <span
            className="flex h-6 w-6 items-center justify-center rounded-full text-[#0B0A12]"
            style={{
              background: 'linear-gradient(135deg, #C8B6FF 0%, #8B5CF6 60%, #FF5470 100%)',
            }}
          >
            <Bot className="h-3.5 w-3.5" />
          </span>
          <span>SPRINT AI</span>
        </button>
      )}

      {/* Non-blocking Live Feedback Toast (top-right) */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 lg:top-5 right-4 lg:right-6 z-50 flex items-center gap-3 rounded-2xl liquid-glass-strong px-4 py-3 text-sm text-[#F5F1E8] max-w-[90vw] sm:max-w-md"
        >
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{
              backgroundColor:
                toastMessage.tone === 'lime'
                  ? '#D8F078'
                  : toastMessage.tone === 'signal'
                    ? '#FF5470'
                    : '#C8B6FF',
            }}
            aria-hidden="true"
          />
          <span>{toastMessage.text}</span>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="ml-1 text-[#C8B6FF]/70 hover:text-[#F5F1E8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
