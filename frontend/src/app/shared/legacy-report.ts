import { analyticsWorkbook, ExcelColumn, ExcelSheet, ExcelValue } from './report-workbook';
import { businessToday } from './date-picker/date-only';

/** The server supplies UTF-8, comma-delimited RFC 4180 CSV with optional BOM. */
export function parseReportCsv(source: string): string[][] {
  const text = source.replace(/^\uFEFF/, '');
  const rows: string[][] = []; let row: string[] = [], field = '', quoted = false, closed = false;
  const push = () => { row.push(field); field = ''; closed = false; };
  const finish = () => { push(); rows.push(row); row = []; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else { quoted = false; closed = true; } }
      else field += c;
    } else if (c === ',') push();
    else if (c === '\r' || c === '\n') { if (c === '\r' && text[i+1] === '\n') i++; finish(); }
    else if (c === '"' && field === '' && !closed) quoted = true;
    else { if (closed || c === '"') throw new Error('Malformed CSV field'); field += c; }
  }
  if (quoted) throw new Error('Unclosed CSV field');
  if (row.length || field.length || closed) finish();
  if (!rows.length || rows[0].length < 2 || rows.some(r => r.length !== rows[0].length)) throw new Error('Invalid CSV shape');
  return rows;
}
export type LegacyReport = 'hr' | 'manager' | 'people' | 'matrix';
const safeNumber = (text: string): ExcelValue => {
  if (!text.trim()) return null;
  if (!/^-?\d+(?:\.\d+)?$/.test(text)) throw new Error('Unexpected numeric report cell');
  const n = Number(text); if (!Number.isFinite(n) || Math.abs(n) > Number.MAX_SAFE_INTEGER) throw new Error('Invalid report number'); return n;
};
function makeSheet(name: string, headers: string[], rows: string[][], numeric: readonly number[], percent: readonly number[] = []): ExcelSheet {
  const columns: ExcelColumn[] = headers.map((label,i) => {
    // Keep the matrix bounded horizontally; longer text wraps and row heights expand.
    const length = rows.reduce((max,row) => Math.max(max, ...row[i].split(/\r?\n/).map(v=>v.length)), label.length);
    return {label, width: Math.max(13, Math.min(numeric.includes(i) ? 24 : 46, length + 4)), ...(percent.includes(i) ? {format:'percent' as const} : {})};
  });
  return {name, title:'SKILLPATH | '+name.toLocaleUpperCase('vi'), columns, rows: rows.map(row => row.map((value,i) => {
    if (!numeric.includes(i)) return value === '' ? null : value; // Preserve IDs, names and server-side formula escaping.
    const n = safeNumber(value); return typeof n === 'number' && percent.includes(i) ? n / 100 : n;
  }))};
}
const assertHeader = (actual: string[], expected: string[]) => {
  if (actual.length !== expected.length || actual.some((value,i)=>value !== expected[i])) throw new Error('Report header changed');
};
export function legacySheets(kind: LegacyReport, source: string): ExcelSheet[] {
  const [headers, ...rows] = parseReportCsv(source);
  switch (kind) {
    case 'hr':
      assertHeader(headers,['Phòng ban','Nhân viên','Kỹ năng đã xác nhận','Chờ Manager','Chờ HR','Lộ trình','Lộ trình hoàn tất','Tiến độ trung bình (%)','Yêu cầu kỹ năng còn thiếu']);
      return [makeSheet('Năng lực phòng ban',headers,rows,[1,2,3,4,5,6,7,8],[7])];
    case 'people':
      assertHeader(headers,['Mã nhân viên','Họ tên','Phòng ban','Vị trí','Kỹ năng','Cấp độ']);
      return [makeSheet('Kết quả tìm nhân sự',headers,rows,[5])];
    case 'manager': {
      assertHeader(headers,['Loại dữ liệu','Nhân viên','Phòng ban','Vị trí','Kỹ năng chính thức','Chờ Manager','Chờ HR','HR đã xác nhận','Đã từ chối','Yêu cầu kỹ năng còn thiếu','Lộ trình','Lộ trình hoàn tất','Tiến độ trung bình (%)','Kỹ năng cần đào tạo','Cấp mục tiêu','Nhân viên còn thiếu','Khóa học']);
      if (rows.some(r=>r[0] !== 'Năng lực' && r[0] !== 'Nhu cầu đào tạo')) throw new Error('Unknown Manager report type');
      const pick = (r: string[], indexes: number[]) => indexes.map(i => r[i]);
      const skill = Array.from({length:12},(_,i)=>i+1), training = [3,13,14,15,16];
      return [makeSheet('Năng lực đội ngũ',pick(headers,skill),rows.filter(r=>r[0]==='Năng lực').map(r=>pick(r,skill)),[3,4,5,6,7,8,9,10,11],[11]),
        makeSheet('Nhu cầu đào tạo',pick(headers,training),rows.filter(r=>r[0]==='Nhu cầu đào tạo').map(r=>pick(r,training)),[2,3])];
    }
    case 'matrix':
      if (headers[0] === 'Mã kỹ năng') {
        assertHeader(headers,['Mã kỹ năng','Kỹ năng','Tổng nhân viên','Ngưỡng','Đạt','Dưới ngưỡng','Chưa xác nhận','Bao phủ (%)']);
        return [makeSheet('Ma trận tổng hợp',headers,rows,[2,3,4,5,6,7],[7])];
      }
      if (headers.slice(0,4).join('|') !== 'Mã nhân viên|Họ tên|Phòng ban|Vị trí') throw new Error('Matrix header changed');
      return [makeSheet('Ma trận kỹ năng',headers,rows,headers.map((_,i)=>i).slice(4))];
  }
}
export async function downloadLegacyExcel(blob: Blob, kind: LegacyReport): Promise<void> {
  if (blob.size > 16*1024*1024) throw new Error('Report too large');
  const source = new TextDecoder('utf-8',{fatal:true}).decode(await blob.arrayBuffer());
  const asOf = businessToday();
  const sheets = legacySheets(kind,source);
  const bytes = analyticsWorkbook({asOf,from:'',to:'',scope:'Dữ liệu theo bộ lọc đã áp dụng và quyền truy cập hiện tại'},sheets);
  const file = new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const url=URL.createObjectURL(file); const link=document.createElement('a');
  try { link.href=url; link.download=`skillpath-${kind}-${asOf.split('-').reverse().join('.')}.xlsx`; link.click(); }
  finally { setTimeout(()=>URL.revokeObjectURL(url),1000); }
}
