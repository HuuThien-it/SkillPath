import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { MatrixFilter, MatrixResult } from './matrix.models';

@Injectable({providedIn: 'root'})
export class MatrixApiService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/skill-matrix';

  load(filter: MatrixFilter, page: number, skillPage: number, positionRows: boolean) {
    return this.http.get<MatrixResult>(this.url, {
      params: this.params(filter).set('page', page).set('skillPage', skillPage).set('positionRows', positionRows)
    });
  }

  options() {
    return this.http.get<{departments: string[]; positions: string[]}>(this.url + '/filter-options');
  }

  export(filter: MatrixFilter) {
    return this.http.get(this.url + '/export.csv', {params: this.params(filter), responseType: 'blob'});
  }

  private params(filter: MatrixFilter): HttpParams {
    return new HttpParams({fromObject: {
      employee: filter.employee, department: filter.department, position: filter.position,
      category: filter.category, skill: filter.skill, threshold: filter.threshold,
      ...(filter.skillIds.length ? {skillIds: filter.skillIds.join(',')} : {}),
      ...(filter.holdersOf ? {holdersOf: filter.holdersOf, belowTarget: filter.belowTarget} : {})
    }});
  }
}
