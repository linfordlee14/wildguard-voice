/**
 * Layout Component Tests
 * 
 * Tests for the responsive Layout component that provides:
 * - Side-by-side on desktop (conversation left, dashboard right)
 * - Tabbed navigation on mobile (conversation primary)
 */

import { render, screen, fireEvent } from '@testing-library/react';
import { Layout } from '../Layout';

// Mock components for testing
const MockConversationPanel = () => <div data-testid="conversation-panel">Conversation Panel</div>;
const MockDashboardPanel = () => <div data-testid="dashboard-panel">Dashboard Panel</div>;

describe('Layout', () => {
  it('renders header with title and description', () => {
    render(
      <Layout
        conversationPanel={<MockConversationPanel />}
        dashboardPanel={<MockDashboardPanel />}
      />
    );

    expect(screen.getByText('WildGuard Voice')).toBeInTheDocument();
    expect(screen.getByText('AI-powered wildlife conservation assistant')).toBeInTheDocument();
  });

  it('renders both panels', () => {
    render(
      <Layout
        conversationPanel={<MockConversationPanel />}
        dashboardPanel={<MockDashboardPanel />}
      />
    );

    expect(screen.getByTestId('conversation-panel')).toBeInTheDocument();
    expect(screen.getByTestId('dashboard-panel')).toBeInTheDocument();
  });

  it('defaults to conversation tab on mobile', () => {
    render(
      <Layout
        conversationPanel={<MockConversationPanel />}
        dashboardPanel={<MockDashboardPanel />}
      />
    );

    // Check that conversation tab is active by default
    const conversationButton = screen.getByRole('tab', { name: /switch to conversation view/i });
    expect(conversationButton).toHaveClass('bg-emerald-600');
  });

  it('can switch between tabs on mobile', () => {
    render(
      <Layout
        conversationPanel={<MockConversationPanel />}
        dashboardPanel={<MockDashboardPanel />}
      />
    );

    // Click dashboard tab
    const dashboardButton = screen.getByRole('tab', { name: /switch to dashboard view/i });
    fireEvent.click(dashboardButton);

    // Check that dashboard tab is now active
    expect(dashboardButton).toHaveClass('bg-emerald-600');
  });

  it('applies custom className', () => {
    const { container } = render(
      <Layout
        conversationPanel={<MockConversationPanel />}
        dashboardPanel={<MockDashboardPanel />}
        className="custom-class"
      />
    );

    expect(container.firstChild).toHaveClass('custom-class');
  });

  it('has proper accessibility attributes', () => {
    render(
      <Layout
        conversationPanel={<MockConversationPanel />}
        dashboardPanel={<MockDashboardPanel />}
      />
    );

    // Check tab roles and attributes
    const conversationTab = screen.getByRole('tab', { name: /switch to conversation view/i });
    const dashboardTab = screen.getByRole('tab', { name: /switch to dashboard view/i });

    expect(conversationTab).toHaveAttribute('aria-selected', 'true');
    expect(dashboardTab).toHaveAttribute('aria-selected', 'false');

    // Check tabpanel roles
    expect(screen.getByRole('tabpanel', { hidden: false })).toBeInTheDocument();
  });
});