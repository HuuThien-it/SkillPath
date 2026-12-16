/** Calendar dates are ISO values, not UTC instants. */
export function dateIso(year: number, month: number, day: number): string {
  return `${String(year).padStart(4,'0')}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
}
export function parseIso(value: string): {year:number; month:number; day:number} | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const year=Number(m[1]), month=Number(m[2]), day=Number(m[3]);
  if (year<1900 || year>9999 || month<1 || month>12 || day<1 || day>daysInMonth(year,month)) return null;
  return {year,month,day};
}
export function daysInMonth(year:number,month:number): number {
  return new Date(Date.UTC(year,month,0)).getUTCDate();
}
export function dateDisplay(value:string):string {
  const d=parseIso(value);
  return d ? `${String(d.day).padStart(2,'0')}.${String(d.month).padStart(2,'0')}.${d.year}` : '';
}
export function calendarDays(year:number,month:number): (string|null)[] {
  const offset=(new Date(Date.UTC(year,month-1,1)).getUTCDay()+6)%7;
  return Array.from({length:42},(_,i)=>{
    const day=i-offset+1;
    return day>=1 && day<=daysInMonth(year,month) ? dateIso(year,month,day) : null;
  });
}
export function businessToday():string {
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}
