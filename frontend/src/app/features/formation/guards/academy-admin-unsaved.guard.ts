import { CanDeactivateFn } from '@angular/router';

export interface AcademyAdminPendingChanges {
  canDeactivate(): boolean;
}

function supportsPendingChanges(component: unknown): component is AcademyAdminPendingChanges {
  return typeof component === 'object'
    && component !== null
    && 'canDeactivate' in component
    && typeof component.canDeactivate === 'function';
}

export const academyAdminUnsavedGuard: CanDeactivateFn<AcademyAdminPendingChanges> = component => {
  if (!supportsPendingChanges(component)) {
    // Fail closed so a route misconfiguration cannot throw or discard an edited form.
    console.error('academyAdminUnsavedGuard is attached to a component without canDeactivate().');
    return false;
  }

  return component.canDeactivate();
};
