import React from 'react';
import { motion } from 'motion/react';
import { StudyProvider, useStudy } from './context/StudyContext';
import { NavigationShell } from './components/NavigationShell';
import { SprintAssistantDrawer } from './components/SprintAssistantDrawer';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { FocusSpacePage } from './pages/FocusSpacePage';
import { RevisionPage } from './pages/RevisionPage';
import { StudyLibraryPage } from './pages/StudyLibraryPage';
import { LogSessionPage } from './pages/LogSessionPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { JournalPage } from './pages/JournalPage';
import { QuestsPage } from './pages/QuestsPage';
import { AssistantPage } from './pages/AssistantPage';
import { HistoryPage } from './pages/HistoryPage';
import { SettingsPage } from './pages/SettingsPage';

function WorkspaceRouter() {
  const { currentPage, prefersReducedMotion } = useStudy();

  if (currentPage === 'landing') {
    return <LandingPage />;
  }

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'focus':
        return <FocusSpacePage />;
      case 'revision':
        return <RevisionPage />;
      case 'library':
        return <StudyLibraryPage />;
      case 'log':
        return <LogSessionPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'journal':
        return <JournalPage />;
      case 'quests':
        return <QuestsPage />;
      case 'assistant':
        return <AssistantPage />;
      case 'history':
        return <HistoryPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <NavigationShell>
      {/* Brief non-blocking morphing liquid accent during page transitions */}
      {!prefersReducedMotion && (
        <motion.div
          key={`liquid-sweep-${currentPage}`}
          aria-hidden="true"
          initial={{ opacity: 0.45, scale: 0.85, borderRadius: '48% 52% 58% 42% / 44% 56% 44% 56%' }}
          animate={{ opacity: 0, scale: 1.25, borderRadius: '50%' }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none fixed top-12 right-12 z-20 h-44 w-44 blur-2xl"
          style={{
            background:
              'radial-gradient(circle, rgba(139,92,246,0.55) 0%, rgba(255,84,112,0.32) 55%, rgba(11,10,18,0) 75%)',
          }}
        />
      )}

      <motion.div
        key={currentPage}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.992 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      >
        {renderPage()}
      </motion.div>
      <SprintAssistantDrawer />
    </NavigationShell>
  );
}

export default function App() {
  return (
    <StudyProvider>
      <WorkspaceRouter />
    </StudyProvider>
  );
}
