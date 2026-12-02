import { Component, OnDestroy } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AcademyCoachSessionService } from '../services/academy-coach-session.service';
import { AcademyFloatingCoachComponent } from '../components/academy-floating-coach/academy-floating-coach.component';

@Component({
  selector: 'app-academy-shell',
  standalone: true,
  imports: [RouterOutlet, AcademyFloatingCoachComponent],
  template: `
    <router-outlet />
    @defer (on viewport) {
      <app-academy-floating-coach />
    } @placeholder {
      <span class="coach-defer-anchor" aria-hidden="true"></span>
    }
  `,
  styles: [`:host { display: block; min-height: 100%; } .coach-defer-anchor { position: fixed; right: 1rem; bottom: 1rem; width: 1px; height: 1px; }`]
})
export class AcademyShellComponent implements OnDestroy {
  constructor(private readonly session: AcademyCoachSessionService) {}

  ngOnDestroy(): void {
    this.session.newConversation();
  }
}
