export interface Employment {
  department: string | null;
  manager: string | null;
  assignmentStatus: string;
  position: string | null;
}

export interface GapAnalysis {
  position: { id: number; name: string; active: boolean };
  skills: { skillId: number; name: string; confirmedLevel: number; requiredLevel: number; gap: number }[];
  coveragePercent: number;
  achieved: number;
  outstanding: number;
}

export type ProjectStatus = 'ONGOING' | 'COMPLETED' | 'CANCELLED';

export interface EmployeeProject {
  id: number;
  name: string;
  projectRole: string;
  startedOn: string;
  endedOn: string | null;
  description: string;
  technologies: string | null;
  source?: 'SELF_REPORTED' | 'STAFFING';
  status: ProjectStatus;
  outcome: string | null;
  version: number;
  skills: { id: number; name: string }[];
}

export const projectStatuses: Record<ProjectStatus, string> = {
  ONGOING: 'Đang thực hiện', COMPLETED: 'Đã hoàn thành', CANCELLED: 'Đã hủy'
};
