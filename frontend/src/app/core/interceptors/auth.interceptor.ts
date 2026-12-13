import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.token();
  // SKILLPATH_PUBLIC_AUTH_OTP_REDIRECT_FIX_V1
  // Login, Google login and the OTP recovery flow must work without an existing JWT.
  const publicAuthPaths = new Set([
    '/api/auth/login',
    '/api/auth/google',
    '/api/auth/google/config',
    '/api/auth/password/forgot',
    '/api/auth/password/verify',
    '/api/auth/password/reset'
  ]);
  const requestPath = request.url.split('?')[0];
  const secured = !publicAuthPaths.has(requestPath) && request.url.startsWith('/api/');
  const authorizedRequest = token && secured
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;

  return next(authorizedRequest).pipe(catchError((error: HttpErrorResponse) => {
    if (secured && token && token === auth.token() && error.status === 401) {
      auth.logout();
      if (!router.url.startsWith('/login')) {
        void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
      }
    }
    return throwError(() => error);
  }));
};
