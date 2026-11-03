import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const approvalGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return ['MANAGER', 'HR'].includes(auth.user()?.role ?? '')
    ? true : router.createUrlTree(['/dashboard']);
};
