export interface MatrixFilter {
  employee: string;
  department: string;
  position: string;
  category: string;
  skill: string;
  skillIds: number[];
  threshold: number;
  holdersOf: number | null;
  belowTarget: boolean;
}

export interface MatrixPage { index: number; size: number; total: number; }

export interface Column {
  id: number; code: string; name: string;
  met: number; below: number; unconfirmed: number; coverage: number | null;
  exposure: 'NONE' | 'ZERO' | 'SINGLE';
}

export interface MatrixRow {
  id: number; name: string; department: string | null; position: string | null;
  levels: Record<number, number | undefined>;
  requirements: {skillId: number; name: string; requiredLevel: number; officialLevel: number | null; gap: number}[];
  positionCoverage: number | null;
}

export interface MatrixResult {
  employeePage?: MatrixPage;
  skillPage: MatrixPage;
  columns: Column[];
  rows?: MatrixRow[];
  summary: {
    employees: number; skills: number; met: number; pairs: number; coverage: number | null;
    zero: number; single: number; threshold: number; shortages: Column[];
    position: {
      coverage: {employees: number; needsDevelopment: number; met: number; required: number; coverage: number | null};
      departments: {department: string | null; employees: number; needsDevelopment: number; missingLevels: number}[];
      skills: {skillId: number; name: string; employees: number; missingLevels: number}[];
      courses: {id: number; title: string; skill: string}[];
    };
  };
}
