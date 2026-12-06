import { createRoute } from '@tanstack/react-router';

import { rootRoute } from './root';
import { RomImportPage } from '@/pages/rom-import/ui/RomImportPage';

export const importRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/import',
  component: RomImportPage,
});
