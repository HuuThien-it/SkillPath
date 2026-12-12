export type ProjectStatus = 'DRAFT' | 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type AssignmentStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export interface Page<T> { items: T[]; total: number; page: number; size: number }
export interface Option { id: number; name: string }
export interface Catalog { departments: Option[]; positions: Option[]; skills: Option[] }

export interface ProjectInput {
  code: string; name: string; description: string; startsOn: string; endsOn: string;
  departmentId: number | null; published: boolean; version?: number;
}
export interface Project extends ProjectInput {
  id: number; department: string | null; status: ProjectStatus; version: number; seats: number; filled: number;
}
export interface RequirementInput { skillId: number | null; minimumLevel: number }
export interface Requirement extends RequirementInput { skillId: number; name: string }
export interface RoleInput {
  name: string; description: string; seats: number; startsOn: string; endsOn: string;
  recruiting: boolean; templatePositionId: number | null; requirements: RequirementInput[];
  acknowledgeImpact: boolean; version?: number;
}
export interface Role extends Omit<RoleInput, 'requirements' | 'acknowledgeImpact'> {
  id: number; projectId: number; version: number; filled: number;
}
export interface RoleDetails { role: Role; requirements: Requirement[]; assignmentsBelowRequirements: number }
export interface ProjectDetails { project: Project; roles: RoleDetails[] }

export interface SkillMatch extends Requirement { officialLevel: number | null; met: boolean }
export interface Match { met: number; required: number; missing: number; levelGap: number; score: number | null; skills: SkillMatch[] }
export interface Candidate {
  employee: {
    employeeId: number; name: string; department: string | null; position: string | null;
    shortlisted: boolean; proposed: boolean; assignmentId: number | null; assignmentStatus: AssignmentStatus | null;
  };
  match: Match;
  peakAllocation: number;
  experience: { projectName: string; roleName: string; startedOn: string; endedOn: string | null; source: 'SELF_REPORTED' | 'STAFFING' }[];
}
export type ProposalStatus = 'PENDING' | 'UNDER_REVIEW' | 'NOT_SELECTED' | 'ASSIGNED' | 'CLOSED';

export interface Proposal {
  id: number;
  projectId: number;
  projectName: string;
  roleId: number;
  roleName: string;
  employeeId: number;
  employeeName: string;
  username: string;
  managerName: string;
  proposedAt: string;
  status: ProposalStatus;
  closureReason: string | null;
  version: number;
  shortlisted: boolean;
  startsOn: string;
  endsOn: string;
}

export interface ProposalDetails {
  proposal: Proposal;
  score: number | null;
  peakAllocation: number;
}

export interface ProposalEvent {
  id: number;
  status: ProposalStatus;
  actorId: number | null;
  reason: string | null;
  recordedAt: string;
}

export interface AssignmentFilters {
  employee?: string;
  assignmentId?: number;
  projectId?: number | null;
  roleId?: number | null;
  departmentId?: number | null;
  status?: AssignmentStatus | '';
  from?: string;
  to?: string;
  minAllocation?: number | null;
  maxAllocation?: number | null;
  workloadOn?: string;
  minWorkload?: number | null;
  maxWorkload?: number | null;
}

export interface AssignmentFilterOptions {
  projects: {id: number; name: string}[];
  departments: {id: number; name: string}[];
  roles: {id: number; name: string; projectId: number}[];
}

export interface AssignmentInput { startsOn: string; endsOn: string; allocation: number; reason: string; version?: number }
export interface Assignment extends Omit<AssignmentInput, 'reason'> {
  employeeActive: boolean;
  id: number; roleId: number; employeeId: number; employeeName: string; projectId: number; projectName: string;
  roleName: string; status: AssignmentStatus; actualStart: string | null; actualEnd: string | null; version: number;
}
export interface AssignmentEvent {
  id: number; assignmentId: number; actorId: number; recordedAt: string;
  action: 'ASSIGNED' | 'UPDATED' | 'COMPLETED' | 'CANCELLED'; reason: string | null;
  beforeState: string | null; afterState: string; matching: string | null;
}
export interface NamedCount extends Option { count: number }
export interface Dashboard {
  open: number; inProgress: number; seats: number; filled: number; remaining: number; fulfillment: number | null;
  inDemandSkills: NamedCount[]; highAllocation: NamedCount[]; atRisk: NamedCount[];
}

export const PROJECT_STATUS: Record<ProjectStatus, string> = {
  DRAFT: 'Bản nháp', OPEN: 'Đang mở', IN_PROGRESS: 'Đang thực hiện', COMPLETED: 'Hoàn thành', CANCELLED: 'Đã hủy'
};
export const ASSIGNMENT_STATUS: Record<AssignmentStatus, string> = {
  ACTIVE: 'Đã phân công', COMPLETED: 'Hoàn thành', CANCELLED: 'Đã hủy'
};
export const WORKLOAD_CONTEXT = 'Phân bổ ghi nhận trong SkillPath. Chỉ số chưa bao gồm nghỉ phép hoặc lịch từ hệ thống ngoài.';
