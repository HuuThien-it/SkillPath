import { Component } from '@angular/core';
import { HrReportsComponent } from './hr-reports.component';

@Component({
  imports: [HrReportsComponent],
  template: '<app-hr-reports [training]="true" />'
})
export class HrTrainingComponent {}

