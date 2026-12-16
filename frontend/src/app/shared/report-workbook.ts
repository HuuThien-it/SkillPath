/** Small, dependency-free OOXML exporter for SkillPath aggregate reports.
 * No formulas or external links are emitted: text is always inlineStr.
 * ZIP uses the STORE method (reports contain small aggregate tables).
 */
export type ExcelValue = string | number | null;
export interface ExcelColumn { label: string; width: number; format?: 'percent' | 'date'; }
export interface ExcelSheet { name: string; title: string; columns: readonly ExcelColumn[]; rows: readonly (readonly ExcelValue[])[]; }
export interface ExcelContext { asOf: string; from: string; to: string; scope: string; }
const enc = new TextEncoder();
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG = 'http://schemas.openxmlformats.org/package/2006/relationships';
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
function xml(value: string): string {
  return value.replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function letter(n: number): string { let s = ''; for (; n > 0; n = Math.floor((n-1)/26)) s = String.fromCharCode(65+(n-1)%26)+s; return s; }
function serialDate(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const ms = Date.parse(value+'T00:00:00Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10) !== value || value < '1900-03-01') return null;
  return ms/86400000+25569;
}
function cell(ref: string, value: ExcelValue, style: number): string {
  if (value === null || (typeof value === 'number' && !Number.isFinite(value))) return `<c r="${ref}" s="${style}"/>`;
  return typeof value === 'number' ? `<c r="${ref}" s="${style}"><v>${value}</v></c>` : `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
}
const styles = declaration+`<styleSheet xmlns="${NS}">
<numFmts count="2"><numFmt numFmtId="164" formatCode="dd.mm.yyyy"/><numFmt numFmtId="165" formatCode="0.0%"/></numFmts>
<fonts count="4"><font><sz val="11"/><color rgb="FF29243C"/><name val="Calibri"/></font><font><b/><sz val="19"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF5637AD"/><name val="Calibri"/></font></fonts>
<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF5136A5"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF0EBFC"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFAF8FE"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFE6E1F0"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="11">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" horizontal="left"/></xf>
<xf numFmtId="0" fontId="3" fillId="3" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="164" fontId="0" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
<xf numFmtId="1" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="1" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="165" fontId="3" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="165" fontId="3" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
function sheetXml(sheet: ExcelSheet, ctx: ExcelContext): string {
  const n = sheet.columns.length;
  if (n < 2 || sheet.rows.some(r => r.length !== n)) throw new Error('Invalid workbook shape');
  const end = letter(n), last = Math.max(7,7+sheet.rows.length);
  const row = (r: number, height: number, cells: string) => `<row r="${r}" ht="${height}" customHeight="1">${cells}</row>`;
  const meta = (r: number, label: string, date: string) => row(r,32,cell(`A${r}`,label,2)+cell(`B${r}`,serialDate(date),3));
  const header = row(7,40,sheet.columns.map((c,i)=>cell(`${letter(i+1)}7`,c.label,4)).join(''));
  const body = sheet.rows.map((values,i)=>row(i+8,Math.min(400,Math.max(26,...values.map((v,j)=>typeof v==='string' ? 15*v.split(/\r?\n/).reduce((sum,line)=>sum+Math.max(1,Math.ceil(line.length/Math.max(8,sheet.columns[j].width-3))),0)+10 : 26))),values.map((v,j)=>{
    const alternate=i%2, c=sheet.columns[j]; const s = c.format==='percent' ? 9+alternate : typeof v==='number' ? 7+alternate : 5+alternate;
    return cell(`${letter(j+1)}${i+8}`,v,s);
  }).join(''))).join('');
  return declaration+`<worksheet xmlns="${NS}"><dimension ref="A1:${end}${last}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane xSplit="1" ySplit="7" topLeftCell="B8" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="B8" sqref="B8"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${sheet.columns.map((c,i)=>`<col min="${i+1}" max="${i+1}" width="${c.width}" customWidth="1"/>`).join('')}</cols><sheetData>${row(1,35,cell('A1',sheet.title,1)+Array.from({length:n-1},(_,i)=>cell(`${letter(i+2)}1`,null,1)).join(''))}${meta(2,'Ngày thống kê',ctx.asOf)}${ctx.from ? meta(3,'Từ ngày phân công',ctx.from) : ''}${ctx.to ? meta(4,'Đến ngày phân công',ctx.to) : ''}${row(5,34,cell('A5','Phạm vi: '+ctx.scope,2))}${header}${body}</sheetData><autoFilter ref="A7:${end}${last}"/><mergeCells count="2"><mergeCell ref="A1:${end}1"/><mergeCell ref="A5:${end}5"/></mergeCells><pageMargins left="0.35" right="0.35" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}
function crc32(bytes: Uint8Array): number {
  let crc=0xffffffff;
  for (const b of bytes) { crc^=b; for(let k=0;k<8;k++) crc=(crc>>>1)^((crc&1)?0xedb88320:0); }
  return (crc^0xffffffff)>>>0;
}
/** ZIP local headers + central directory; sizes/CRC are known before writing. */
function zip(files: readonly [string,string][]): Uint8Array<ArrayBuffer> {
  const entries=files.map(([name,text])=>({name:enc.encode(name),data:enc.encode(text)}));
  const size=22+entries.reduce((s,e)=>s+30+46+2*e.name.length+e.data.length,0);
  if(size>16*1024*1024) throw new Error('Workbook too large');
  const out=new Uint8Array(size), view=new DataView(out.buffer); let p=0;
  const u16=(v:number)=>{view.setUint16(p,v,true);p+=2;},u32=(v:number)=>{view.setUint32(p,v,true);p+=4;}, put=(v:Uint8Array)=>{out.set(v,p);p+=v.length;};
  const directory=entries.map(e=>{const offset=p, crc=crc32(e.data);u32(0x04034b50);u16(20);u16(0x800);u16(0);u16(0);u16(0x21);u32(crc);u32(e.data.length);u32(e.data.length);u16(e.name.length);u16(0);put(e.name);put(e.data);return {...e,offset,crc};});
  const start=p;
  for(const e of directory){u32(0x02014b50);u16(20);u16(20);u16(0x800);u16(0);u16(0);u16(0x21);u32(e.crc);u32(e.data.length);u32(e.data.length);u16(e.name.length);u16(0);u16(0);u16(0);u16(0);u32(0);u32(e.offset);put(e.name);}
  const centralSize=p-start;u32(0x06054b50);u16(0);u16(0);u16(entries.length);u16(entries.length);u32(centralSize);u32(start);u16(0);
  if(p!==out.length) throw new Error('ZIP size mismatch'); return out;
}
export function analyticsWorkbook(ctx: ExcelContext, sheets: readonly ExcelSheet[]): Uint8Array<ArrayBuffer> {
  if(!sheets.length || sheets.length>4) throw new Error('Invalid workbook sheet count');
  const rels=(links:string)=>declaration+`<Relationships xmlns="${PKG}">${links}</Relationships>`;
  const relationship=(id:string,type:string,target:string)=>`<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"/>`;
  const overrides=sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('');
  const files:[string,string][]=[
    ['[Content_Types].xml',declaration+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${overrides}</Types>`],
    ['_rels/.rels',rels(relationship('rId1','officeDocument','xl/workbook.xml'))],
    ['xl/workbook.xml',declaration+`<workbook xmlns="${NS}" xmlns:r="${REL}"><bookViews><workbookView/></bookViews><sheets>${sheets.map((s,i)=>`<sheet name="${xml(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels',rels(sheets.map((_,i)=>relationship(`rId${i+1}`,'worksheet',`worksheets/sheet${i+1}.xml`)).join('')+relationship(`rId${sheets.length+1}`,'styles','styles.xml'))],
    ['xl/styles.xml',styles],...sheets.map((s,i):[string,string]=>[`xl/worksheets/sheet${i+1}.xml`,sheetXml(s,ctx)])];
  return zip(files);
}
