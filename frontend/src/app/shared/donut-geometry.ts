export interface AnalyticsSlice { label: string; count: number; color: string; }

export function donutGeometry(slices: readonly AnalyticsSlice[]) {
  const total = slices.reduce((sum, s) => sum + s.count, 0);
  let offset = 0;
  return { total, slices: slices.map((slice, index) => {
    const percent = total > 0 ? 100 * slice.count / total : 0;
    const row = { ...slice, index, percent, offset };
    offset += percent;
    return row;
  }) };
}
