/**
 * Progression Configuration Route
 *
 * Mounts the feature component. Open to a signed-out visitor like every other configuration section
 * — client route protection is an explicit allow-list and the default is open (v3 D6).
 *
 * **Validates: Requirements 19.4, 23**
 */

import { createFileRoute } from '@tanstack/react-router';
import { ProgressionConfigPanel } from '../../components/config/progression/ProgressionConfigPanel';

export const Route = createFileRoute('/config/progression')({
  component: ProgressionConfig,
});

/** Exported for tests: automatic code splitting makes `Route.options.component` a lazy wrapper. */
export function ProgressionConfig() {
  return (
    <div className="max-w-7xl mx-auto p-6">
      <ProgressionConfigPanel />
    </div>
  );
}
