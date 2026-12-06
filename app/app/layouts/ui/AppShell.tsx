import type { CSSProperties } from 'react';
import { Outlet } from '@tanstack/react-router';
import { SIDEBAR_WIDTH, SidebarProvider } from 'ui/components/Sidebar';

import { AppSidebar } from '@/widgets/app-sidebar/ui/AppSidebar';
import { SettingsDialog } from '@/features/settings/ui/SettingsDialog';

export function AppShell() {
  return (
    <SidebarProvider defaultOpen className="contents">
      <div
        className="bg-sidebar flex h-screen w-screen"
        style={{ '--sidebar-width': SIDEBAR_WIDTH } as CSSProperties}
      >
        <AppSidebar />
        <main className="bg-background shadow-card m-2 ml-0 flex min-w-0 grow flex-col overflow-hidden rounded-lg">
          <Outlet />
        </main>
      </div>
      <SettingsDialog />
    </SidebarProvider>
  );
}
