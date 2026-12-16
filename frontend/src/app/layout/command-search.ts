export interface CommandEntry {
  path: string;
  label: string;
  icon: string;
  group: string;
}
export interface CommandGroup {
  label: string;
  links: readonly (Omit<CommandEntry, 'group'> & {roles: readonly string[]})[];
}

const aliases: Record<string, string> = {
  '/dashboard': 'dashboard home trang chu', '/admin/dashboard': 'dashboard admin trang chu',
  '/talent-analytics': 'analytics bao cao talent nhan tai', '/skill-matrix': 'skill matrix ma tran',
  '/people-search': 'people search nhan su', '/profile': 'profile settings ho so cai dat',
  '/work-center': 'work center tasks cong viec', '/notifications': 'notification thong bao',
  '/training': 'training learning khoa hoc dao tao hoc tap', '/roadmap': 'roadmap lo trinh',
  '/positions': 'skill gap competency framework', '/approvals': 'approval review phe duyet',
  '/my-skills': 'my skills ky nang', '/staffing/projects': 'staffing project du an',
  '/admin/users': 'users accounts tai khoan', '/evidence': 'evidence certificate minh chung'
};

export function normalizeCommand(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function commandsFor(groups: readonly CommandGroup[], role: string | undefined): CommandEntry[] {
  if (!role) return [];
  const seen = new Set<string>();
  const entries: CommandEntry[] = [];
  for (const group of groups) for (const link of group.links) {
    if (!link.roles.includes(role) || seen.has(link.path)) continue;
    seen.add(link.path);
    entries.push({path:link.path,label:link.label,icon:link.icon,group:group.label});
  }
  return entries;
}

export function searchCommands(entries: readonly CommandEntry[], query: string): CommandEntry[] {
  const needle = normalizeCommand(query);
  if (!needle) return [...entries];
  const tokens = needle.split(' ');
  return entries.map((entry, index) => {
    const label = normalizeCommand(entry.label);
    const corpus = normalizeCommand([entry.label,entry.group,entry.path,aliases[entry.path] ?? ''].join(' '));
    const matches = tokens.every(token => corpus.includes(token));
    const score = label === needle ? 4 : label.startsWith(needle) ? 3 : label.includes(needle) ? 2 : tokens.every(t => label.includes(t)) ? 1 : 0;
    return {entry,index,matches,score};
  }).filter(x=>x.matches).sort((a,b)=>b.score-a.score || a.index-b.index).map(x=>x.entry);
}
