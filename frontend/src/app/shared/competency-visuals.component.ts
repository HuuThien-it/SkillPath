import { Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PAGE_SIZE, VisualTarget, VisualSkill, level, point, polygon, orderedSkills, shortLabel, missing } from './competency-visuals';

@Component({
  selector: 'sp-competency-visuals',
  imports: [RouterLink],
  templateUrl: './competency-visuals.component.html',
  styleUrl: './competency-visuals.component.css'
})
export class CompetencyVisualsComponent {
  readonly targets = input.required<readonly VisualTarget[]>();
  readonly person = input('Nhân viên');
  readonly personal = input(false);
  readonly selectedTarget = signal<number | null>(null);
  readonly requestedPage = signal(0);
  readonly selectedSkill = signal<number | null>(null);
  readonly mode = signal<'both'|'galaxy'|'radar'>('both');
  readonly target = computed<VisualTarget | null>(() => this.targets().find(t => t.position.id === this.selectedTarget()) ?? this.targets().at(0) ?? null);
  readonly ordered = computed(() => orderedSkills(this.target()?.skills ?? []));
  readonly pages = computed(() => Math.max(1,Math.ceil(this.ordered().length/PAGE_SIZE)));
  readonly page = computed(() => Math.min(this.requestedPage(),this.pages()-1));
  readonly skills = computed(() => this.ordered().slice(this.page()*PAGE_SIZE,(this.page()+1)*PAGE_SIZE));
  readonly selected = computed<VisualSkill | null>(() => this.skills().find(s => s.skillId===this.selectedSkill()) ?? this.skills().at(0) ?? null);
  readonly met = computed(() => this.ordered().filter(s=>missing(s)===0).length);
  readonly rings = [1,2,3,4,5];
  readonly point = point;
  readonly level = level;
  readonly missing = missing;
  readonly short = shortLabel;
  readonly initials = computed(() => this.person().trim().split(/\s+/).slice(-2).map(x=>Array.from(x)[0] ?? '').join('').toUpperCase() || 'NV');
  readonly requiredPolygon = computed(() => polygon(this.skills(),s=>s.requiredLevel));
  readonly confirmedPolygon = computed(() => polygon(this.skills(),s=>s.confirmedLevel));
  ringPolygon(ring:number):string { return polygon(this.skills(),()=>ring); }
  chooseTarget(event:Event):void {
    const id=Number((event.target as HTMLSelectElement).value);
    if (!this.targets().some(t=>t.position.id===id)) return;
    this.selectedTarget.set(id);this.requestedPage.set(0);this.selectedSkill.set(null);
  }
  changePage(delta:number):void { this.requestedPage.set(Math.max(0,Math.min(this.pages()-1,this.page()+delta)));this.selectedSkill.set(null); }
  select(skill:VisualSkill):void { this.selectedSkill.set(skill.skillId); }
  chooseMode(mode:'both'|'galaxy'|'radar'):void { this.mode.set(mode); }
}
