import type { CSSProperties } from 'react';
import { Outlet } from '@tanstack/react-router';
import { SIDEBAR_WIDTH, SidebarProvider } from 'ui/components/Sidebar';

import { AppSidebar } from '@/widgets/app-sidebar/ui/AppSidebar';
import { MobileTabBar } from '@/widgets/app-sidebar/ui/MobileTabBar';
import { SettingsDialog } from '@/features/settings/ui/SettingsDialog';

export function AppShell() {
  return (
    <SidebarProvider defaultOpen className="contents">
      <div
        className="bg-sidebar flex h-dvh w-screen flex-col md:h-screen md:flex-row"
        style={{ '--sidebar-width': SIDEBAR_WIDTH } as CSSProperties}
      >
        <AppSidebar />
        <main className="native-page bg-background flex min-h-0 min-w-0 grow flex-col overflow-hidden pt-[env(safe-area-inset-top)] md:shadow-card md:m-2 md:ml-0 md:rounded-lg md:pt-0">
          <Outlet />
        </main>
        <MobileTabBar />
      </div>
      <SettingsDialog />
    </SidebarProvider>
  );
}
