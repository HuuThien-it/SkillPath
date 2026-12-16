export type DrillKind = 'competency'|'training'|'capacity';
export interface DrillDepartment {
  id:number; name:string; employees:number; requirements:number; met:number;
  trainingAssigned:number; trainingCompleted:number; trainingCancelled:number;
  unallocated:number; partiallyAllocated:number; fullyAllocated:number;
}
export interface DrillSelection { kind:DrillKind; index:number; }
export const drillLabels:Record<DrillKind,readonly string[]> = {
  competency:['Đạt yêu cầu','Chưa đạt'],
  training:['Hoàn thành','Đang xử lý','Đã hủy'],
  capacity:['Chưa phân bổ','Phân bổ một phần','Đủ tải ≥100%']
};
export function drillRows(departments:readonly DrillDepartment[], selection:DrillSelection) {
  const {kind,index}=selection;
  return departments.map(d=>{
    const values = kind==='competency' ? [d.met,d.requirements-d.met] : kind==='training' ? [d.trainingCompleted,d.trainingAssigned-d.trainingCompleted-d.trainingCancelled,d.trainingCancelled] : [d.unallocated,d.partiallyAllocated,d.fullyAllocated];
    const denominator=kind==='competency'?d.requirements:kind==='training'?d.trainingAssigned:d.employees;
    const count=values[index] ?? 0;
    return {id:d.id,name:d.name,count,denominator,percent:denominator>0?count*100/denominator:null};
  }).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'vi')||a.id-b.id);
}
