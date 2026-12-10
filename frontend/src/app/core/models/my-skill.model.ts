export type SkillRequestStatus = 'PENDING_MANAGER' | 'APPROVED_MANAGER' | 'REJECTED' | 'CONFIRMED_HR';

export interface ConfirmedSkill {
  skillId: number;
  skillCode: string;
  skillName: string;
  level: number;
  confirmedAt: string;
  category: 'TECHNICAL' | 'SOFT';
}

export interface MySkillRequest {
  id: number;
  skillId: number;
  skillCode: string;
  skillName: string;
  selfLevel: number;
  experience: string | null;
  evidenceUrl: string | null;
  status: SkillRequestStatus;
  submittedAt: string;
  managerLevel: number | null;
  managerComment: string | null;
  hrComment: string | null;
  managerDecision: string | null;
  managerReviewedAt: string | null;
  hrDecision: string | null;
  hrReviewedAt: string | null;
  confirmedLevel: number | null;
}

export interface CreateMySkillRequest {
  skillId: number;
  selfLevel: number;
  experience: string;
  evidenceUrl: string;
}
