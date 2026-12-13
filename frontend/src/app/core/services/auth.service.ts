import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { AppUser, AuthSession } from '../models/auth.model';

const STORAGE_KEY = 'skillpath.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  readonly session = signal<AuthSession | null>(this.restore());
  readonly user = computed(() => this.session()?.user ?? null);
  readonly canManageSkills = computed(() => ['ADMIN', 'HR'].includes(this.user()?.role ?? ''));
  readonly isAdmin = computed(() => this.user()?.role === 'ADMIN');

  token(): string | null { return this.session()?.token ?? null; }

  login(username: string, password: string): Observable<AuthSession> {
    return this.http.post<AuthSession>('/api/auth/login', { username, password }).pipe(
      tap(session => this.save(session))
    );
  }

  loginWithGoogle(idToken: string): Observable<AuthSession> {
    return this.http.post<AuthSession>('/api/auth/google', { idToken }).pipe(
      tap(session => this.save(session))
    );
  }
  verify(): Observable<AppUser> {
    const token = this.token();
    return this.http.get<AppUser>('/api/auth/me').pipe(
      tap(user => {
        const current = this.session();
        if (current && current.token === token) this.save({ ...current, user });
      })
    );
  }

  logout(): void {
    sessionStorage.removeItem(STORAGE_KEY);
    this.session.set(null);
  }

  private save(session: AuthSession): void {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    this.session.set(session);
  }

  private restore(): AuthSession | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      const parsed: AuthSession | null = raw ? JSON.parse(raw) : null;
      return parsed?.token && parsed.user?.username ? parsed : null;
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
  }
}
