/**
 * Layout Component
 * 
 * Responsive layout that provides:
 * - Side-by-side on desktop (conversation left, dashboard right)
 * - Tabbed navigation on mobile (conversation primary)
 * 
 * Requirements: 11.1, 11.2 - Mobile responsive design, conversation interface primary on mobile
 */

import { useState } from 'react';
import { MessageSquare, Map, BarChart3 } from 'lucide-react';

export interface LayoutProps {
  /** Conversation panel component */
  conversationPanel: React.ReactNode;
  /** Dashboard panel component */
  dashboardPanel: React.ReactNode;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Layout Component
 * 
 * Provides responsive layout with desktop side-by-side and mobile tabbed views.
 * On mobile, conversation is the primary tab with dashboard accessible via navigation.
 */
export function Layout({ 
  conversationPanel, 
  dashboardPanel, 
  className = '' 
}: LayoutProps) {
  // Mobile tab state - conversation is primary (default)
  const [activeTab, setActiveTab] = useState<'conversation' | 'dashboard'>('conversation');

  // Handle keyboard navigation for tabs
  const handleTabKeyDown = (event: React.KeyboardEvent, tab: 'conversation' | 'dashboard') => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setActiveTab(tab);
    }
  };

  return (
    <div className={`h-screen flex flex-col bg-zinc-900 ${className}`}>
      {/* Skip links for keyboard navigation */}
      <div className="sr-only focus-within:not-sr-only">
        <a
          href="#main-content"
          className="absolute top-0 left-0 z-50 px-4 py-2 bg-emerald-600 text-white rounded-br-lg focus:outline-none focus:ring-2 focus:ring-emerald-400"
        >
          Skip to main content
        </a>
        <a
          href="#conversation-panel"
          className="absolute top-0 left-32 z-50 px-4 py-2 bg-emerald-600 text-white rounded-br-lg focus:outline-none focus:ring-2 focus:ring-emerald-400"
        >
          Skip to conversation
        </a>
        <a
          href="#dashboard-panel"
          className="absolute top-0 left-64 z-50 px-4 py-2 bg-emerald-600 text-white rounded-br-lg focus:outline-none focus:ring-2 focus:ring-emerald-400"
        >
          Skip to dashboard
        </a>
      </div>
      {/* Header */}
      <header className="flex-shrink-0 bg-zinc-800 border-b border-zinc-700 px-4 py-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-contrast-high">WildGuard Voice</h1>
            <p className="text-sm text-contrast-medium">AI-powered wildlife conservation assistant</p>
          </div>
          
          {/* Mobile tab navigation - only visible on mobile */}
          <nav className="flex lg:hidden" role="tablist" aria-label="Main navigation">
            <button
              onClick={() => setActiveTab('conversation')}
              onKeyDown={(e) => handleTabKeyDown(e, 'conversation')}
              className={`flex items-center gap-2 px-3 py-2 min-w-[44px] min-h-[44px] touch-target rounded-lg text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-zinc-800 ${
                activeTab === 'conversation'
                  ? 'bg-emerald-600 text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-700'
              }`}
              role="tab"
              aria-selected={activeTab === 'conversation'}
              aria-controls="conversation-panel"
              tabIndex={0}
            >
              <MessageSquare className="w-4 h-4" />
              <span className="hidden sm:inline">Voice</span>
            </button>
            <button
              onClick={() => setActiveTab('dashboard')}
              onKeyDown={(e) => handleTabKeyDown(e, 'dashboard')}
              className={`flex items-center gap-2 px-3 py-2 min-w-[44px] min-h-[44px] touch-target rounded-lg text-sm font-medium transition-colors ml-1 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-zinc-800 ${
                activeTab === 'dashboard'
                  ? 'bg-emerald-600 text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-700'
              }`}
              role="tab"
              aria-selected={activeTab === 'dashboard'}
              aria-controls="dashboard-panel"
              tabIndex={0}
            >
              <Map className="w-4 h-4" />
              <span className="hidden sm:inline">Map</span>
            </button>
          </nav>

          {/* Desktop indicator - only visible on desktop */}
          <div className="hidden lg:flex items-center gap-4 text-sm text-zinc-400">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4" />
              <span>Voice Assistant</span>
            </div>
            <div className="w-px h-4 bg-zinc-600" />
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4" />
              <span>Dashboard</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main content area */}
      <main id="main-content" className="flex-1 min-h-0 overflow-hidden">
        {/* Desktop layout - side by side */}
        <div className="hidden lg:flex h-full">
          {/* Conversation panel - left side on desktop */}
          <div id="conversation-panel" className="w-1/2 border-r border-zinc-700">
            {conversationPanel}
          </div>
          
          {/* Dashboard panel - right side on desktop */}
          <div id="dashboard-panel" className="w-1/2">
            {dashboardPanel}
          </div>
        </div>

        {/* Mobile layout - tabbed */}
        <div className="lg:hidden h-full">
          {/* Conversation tab content */}
          <div 
            id="conversation-panel"
            className={`h-full ${activeTab === 'conversation' ? 'block' : 'hidden'}`}
            role="tabpanel"
            aria-labelledby="conversation-tab"
            aria-hidden={activeTab !== 'conversation'}
            tabIndex={activeTab === 'conversation' ? 0 : -1}
          >
            {conversationPanel}
          </div>

          {/* Dashboard tab content */}
          <div 
            id="dashboard-panel"
            className={`h-full ${activeTab === 'dashboard' ? 'block' : 'hidden'}`}
            role="tabpanel"
            aria-labelledby="dashboard-tab"
            aria-hidden={activeTab !== 'dashboard'}
            tabIndex={activeTab === 'dashboard' ? 0 : -1}
          >
            {dashboardPanel}
          </div>
        </div>
      </main>

      {/* Mobile tab bar - bottom navigation for better thumb reach */}
      <nav className="lg:hidden flex-shrink-0 bg-zinc-800 border-t border-zinc-700 px-4 py-2" role="tablist" aria-label="Mobile navigation">
        <div className="flex justify-center gap-2">
          <button
            id="conversation-tab"
            onClick={() => setActiveTab('conversation')}
            onKeyDown={(e) => handleTabKeyDown(e, 'conversation')}
            className={`flex-1 flex flex-col items-center gap-1 py-3 px-3 min-h-[44px] touch-target rounded-lg text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-zinc-800 ${
              activeTab === 'conversation'
                ? 'bg-emerald-600 text-white'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-700'
            }`}
            role="tab"
            aria-selected={activeTab === 'conversation'}
            aria-controls="conversation-panel"
            tabIndex={0}
          >
            <MessageSquare className="w-5 h-5" />
            <span>Voice Assistant</span>
          </button>
          
          <button
            id="dashboard-tab"
            onClick={() => setActiveTab('dashboard')}
            onKeyDown={(e) => handleTabKeyDown(e, 'dashboard')}
            className={`flex-1 flex flex-col items-center gap-1 py-3 px-3 min-h-[44px] touch-target rounded-lg text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-zinc-800 ${
              activeTab === 'dashboard'
                ? 'bg-emerald-600 text-white'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-700'
            }`}
            role="tab"
            aria-selected={activeTab === 'dashboard'}
            aria-controls="dashboard-panel"
            tabIndex={0}
          >
            <Map className="w-5 h-5" />
            <span>Dashboard</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

export default Layout;