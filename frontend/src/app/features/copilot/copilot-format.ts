export type Span = { kind: 'text' | 'bold' | 'italic' | 'code'; text: string };
export type Block = { kind: 'heading' | 'paragraph' | 'bullet' | 'number' | 'code' | 'math'; spans: Span[]; text: string; index?: string };
// No HTML, URLs, DOM writes, or sanitizer bypass. All values are rendered using interpolation.
export function inline(text: string): Span[] {
  const result: Span[] = [];
  const pattern = /`([^`\n]+)`|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|(?<!\$)\$([^$\n]+)\$(?!\$)/g;
  let at = 0;
  for (const m of text.matchAll(pattern)) {
    const start = m.index!;
    if (start > at) result.push({kind:'text',text:text.slice(at,start)});
    result.push({kind:m[1]!==undefined?'code':m[2]!==undefined?'bold':m[3]!==undefined?'italic':'text',text:m[1]??m[2]??m[3]??readableMath(m[4])});
    at = start + m[0].length;
  }
  if (at < text.length) result.push({kind:'text',text:text.slice(at)});
  return result;
}
// Readable fallback for common simple LaTeX arithmetic; unsupported commands remain literal.
export function readableMath(text: string): string {
  return text.replace(/\\text\{([^{}]*)\}/g,'$1')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g,'($1 / $2)')
    .replace(/\\(?:left|right)\s*/g,'').replace(/\\times\b/g,'×')
    .replace(/\\div\b/g,'÷').replace(/\\cdot\b/g,'·').replace(/\\%/g,'%');
}
export function formatAnswer(input: string): Block[] {
  const blocks: Block[] = [];
  const lines = input.slice(0, 40000).replace(/\r\n?/g,'\n').split('\n');
  const add = (kind: Block['kind'], text: string, index?: string) => blocks.push({kind,text,spans:kind==='code'||kind==='math'?[]:inline(text),index});
  for (let i=0;i<lines.length;i++) {
    const raw=lines[i], line=raw.trim();
    if (!line) continue;
    if (/^```/.test(line)) {
      const code: string[]=[];
      while (++i<lines.length && !/^```\s*$/.test(lines[i].trim())) code.push(lines[i]);
      add('code',code.join('\n')); continue;
    }
    if (line.startsWith('$$')) {
      let formula=line.slice(2);
      if (formula.endsWith('$$')) formula=formula.slice(0,-2);
      else { while (++i<lines.length) {const part=lines[i]; if(part.trimEnd().endsWith('$$')) {formula+='\n'+part.trimEnd().slice(0,-2);break;} formula+='\n'+part;} }
      add('math',readableMath(formula.trim()));continue;
    }
    const heading=line.match(/^#{1,6}\s+(.+)$/);
    const bullet=line.match(/^[-+*]\s+(.+)$/);
    const number=line.match(/^(\d{1,4})[.)]\s+(.+)$/);
    if(heading) add('heading',heading[1]);
    else if(bullet) add('bullet',bullet[1]);
    else if(number) add('number',number[2],number[1]+'.');
    else add('paragraph',line);
  }
  return blocks;
}
export function normalizeTopic(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').trim();
}
