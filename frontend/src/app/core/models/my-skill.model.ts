import type { ReviewEntry } from '../services/approval.service';

export type SkillRequestStatus = 'PENDING_MANAGER' | 'APPROVED_MANAGER' | 'EVIDENCE_MANAGER' | 'EVIDENCE_HR' | 'REJECTED' | 'CONFIRMED_HR';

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
  history?: ReviewEntry[];
}

export interface CreateMySkillRequest {
  skillId: number;
  selfLevel: number;
  experience: string;
  evidenceUrl: string;
}
