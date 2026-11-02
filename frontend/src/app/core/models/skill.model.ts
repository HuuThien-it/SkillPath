export type SkillCategory = 'TECHNICAL' | 'SOFT';

export interface Skill {
  id: number;
  code: string;
  name: string;
  category: SkillCategory;
  description: string | null;
}

export interface SkillPayload {
  code: string;
  name: string;
  category: SkillCategory;
  description: string;
}

export interface ApiHealth {
  status: string;
  database: string;
}

export interface SkillCapabilities {
  demoWritesEnabled: boolean;
}
