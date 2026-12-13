import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from '../core/services/auth.service';

interface Thumbnail { id: number; image: string; }
interface PendingThumbnail {
  id: number;
  token: string;
  deliver: (image: string | null) => void;
}

@Injectable({ providedIn: 'root' })
export class AvatarService {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly queued = new Set<PendingThumbnail>();
  private scheduled = false;
  private readonly change = signal(0);
  readonly revision = this.change.asReadonly();

  thumbnail(id: number, token: string): Observable<string | null> {
    return new Observable(subscriber => {
      const request = {
        id, token,
        deliver: (image: string | null) => {
          subscriber.next(image);
          subscriber.complete();
        }
      };
      this.queued.add(request);
      if (!this.scheduled) {
        this.scheduled = true;
        setTimeout(() => this.flush());
      }
      return () => this.queued.delete(request);
    });
  }

  ownImage(): Observable<Blob> {
    return this.http.get('/api/profile/me/avatar', { responseType: 'blob' });
  }

  upload(file: File): Observable<void> {
    const body = new FormData();
    body.append('file', file);
    return this.http.put<void>('/api/profile/me/avatar', body);
  }

  remove(): Observable<void> {
    return this.http.delete<void>('/api/profile/me/avatar');
  }

  refresh(): void {
    this.change.update(value => value + 1);
  }

  private flush(): void {
    this.scheduled = false;
    const token = this.auth.token();
    const batch = [...this.queued];
    this.queued.clear();
    const byId = new Map<number, PendingThumbnail[]>();
    for (const request of batch) {
      if (request.token !== token) {
        request.deliver(null);
        continue;
      }
      const matching = byId.get(request.id) ?? [];
      matching.push(request);
      byId.set(request.id, matching);
    }
    const ids = [...byId.keys()];
    for (let start = 0; start < ids.length; start += 24) {
      const chunk = ids.slice(start, start + 24);
      this.http.post<Thumbnail[]>('/api/profile/avatar-thumbnails', { ids: chunk }).subscribe({
        next: thumbnails => {
          const images = new Map(thumbnails.map(item => [item.id, item.image]));
          for (const id of chunk) {
            const image = this.auth.token() === token ? images.get(id) ?? null : null;
            byId.get(id)?.forEach(request => request.deliver(image));
          }
        },
        error: () => {
          for (const id of chunk) byId.get(id)?.forEach(request => request.deliver(null));
        }
      });
    }
  }
}
