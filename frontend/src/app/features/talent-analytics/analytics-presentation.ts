export type { AnalyticsSlice } from '../../shared/donut-geometry';
export { donutGeometry } from '../../shared/donut-geometry';

/** Only display ISO calendar dates; do not convert through a browser timezone. */
export function displayDate(value: string | null | undefined): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  return match ? `${match[3]}.${match[2]}.${match[1]}` : '—';
}

/** Standard CSV for data exchange: UTF-8 BOM, comma separator, formula escaping. Use XLSX for styled Excel reports. */
export function excelCsv(rows: readonly (readonly (string | number)[])[]): string {
  const cell = (value: string | number): string => {
    if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
    let text = value;
    if (/^\s*[=+@-]|^[\x00-\x1f]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  };
  return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
