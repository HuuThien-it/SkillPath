import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

// Keep the address bar clean when a user opens the app from an external link.
// Remove marketing parameters only; preserve application parameters and hash.
const url = new URL(window.location.href);
const marketingKeys: string[] = [];
url.searchParams.forEach((_value, key) => {
  if (key.toLowerCase().startsWith('utm_')) marketingKeys.push(key);
});
if (marketingKeys.length > 0) {
  marketingKeys.forEach(key => url.searchParams.delete(key));
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
}

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
