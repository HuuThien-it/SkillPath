export interface ManagerAssignment {
  employeeId: number;
  managerId: number;
  managerName: string;
  assignedAt: string;
}

export interface ApprovalRequest {
  id: number;
  employeeId: number;
  employeeName: string;
  skillName: string;
  skillCode: string;
  selfLevel: number;
  experience: string | null;
  evidenceUrl: string | null;
  status: 'PENDING_MANAGER' | 'APPROVED_MANAGER' | 'EVIDENCE_MANAGER' | 'EVIDENCE_HR' | 'REJECTED' | 'CONFIRMED_HR';
  submittedAt: string;
  managerLevel: number | null;
  managerComment: string | null;
  trainingEnrollmentId?: number | null;
}

export interface ManagerReviewPayload {
  approve: boolean;
  evaluatedLevel: number | null;
  comment: string;
}

export interface HrReviewPayload {
  confirm: boolean;
  comment: string;
}
