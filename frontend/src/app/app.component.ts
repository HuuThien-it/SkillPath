import { Component, inject } from '@angular/core';
import { ThemeService } from './shared/theme/theme.service';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: '<router-outlet></router-outlet>'
})
export class AppComponent {
  readonly theme = inject(ThemeService);
}
