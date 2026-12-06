import * as React from 'react';

export type SidebarContextProps = {
  state: 'expanded' | 'collapsed';
  open: boolean;
  setOpen: (open: boolean) => void;
  /** Collapses without saving it as the user's choice. */
  collapseTemporarily: () => void;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  isMobile: boolean;
  toggleSidebar: () => void;
};

/**
 * Lives outside `components/Sidebar.tsx` so that a hot update of that file,
 * or of anything it imports, keeps this one context object. A second object
 * would leave already-mounted consumers reading a provider that no longer
 * exists.
 */
export const SidebarContext = React.createContext<SidebarContextProps | null>(
  null,
);

export function useSidebar() {
  const context = React.useContext(SidebarContext);
  if (!context) {
    throw new Error('useSidebar must be used within a SidebarProvider.');
  }

  return context;
}
