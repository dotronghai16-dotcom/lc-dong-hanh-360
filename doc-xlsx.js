// Đọc .xlsx và .csv ngay trong trình duyệt, không thư viện ngoài, tệp không rời khỏi máy cho tới khi ASM bấm Nạp.
const giaiMa = s => s.replace(/&(lt|gt|quot|apos|amp|#x[\da-f]+|#\d+);/gi, (_, e) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[e.toLowerCase()] ?? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)));
const chuT = x => [...x.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => giaiMa(m[1])).join('');
const cot = r => { let n = 0; for (const c of r) { const k = c.charCodeAt(0); if (k < 65) break; n = n * 26 + k - 64 } return n - 1 };
async function moZip(buf) {
  const v = new DataView(buf), b = new Uint8Array(buf); let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('Tệp không phải .xlsx hợp lệ.');
  const f = {}; let p = v.getUint32(e + 16, true); for (let i = 0, n = v.getUint16(e + 10, true); i < n; i++) { const nl = v.getUint16(p + 28, true); f[new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl))] = { k: v.getUint16(p + 10, true), s: v.getUint32(p + 20, true), o: v.getUint32(p + 42, true) }; p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true) }
  return async ten => { const x = f[ten]; if (!x) return null; const s = x.o + 30 + v.getUint16(x.o + 26, true) + v.getUint16(x.o + 28, true), d = b.subarray(s, s + x.s); return x.k === 0 ? new TextDecoder().decode(d) : new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() };
}
export async function docXlsx(buf) {
  const lay = await moZip(buf), wb = await lay('xl/workbook.xml'), rel = await lay('xl/_rels/workbook.xml.rels'), ss = (await lay('xl/sharedStrings.xml')) || ''; const st = [...ss.matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map(m => m[1] ? chuT(m[1]) : '');
  const thuoc = (t, k) => t.match(new RegExp(`(?:^|\\s)${k}="([^"]*)"`))?.[1], rs = Object.fromEntries([...rel.matchAll(/<Relationship\s[^>]*>/g)].map(m => [thuoc(m[0], 'Id'), thuoc(m[0], 'Target')])); const ra = [];
  for (const m of wb.matchAll(/<sheet\s[^>]*>/g)) { if (/state="(very)?hidden"/i.test(m[0])) continue; const t = rs[thuoc(m[0], 'r:id')], x = await lay(t.startsWith('/') ? t.slice(1) : 'xl/' + t); if (!x) continue; const bang = [];
    for (const r of x.matchAll(/<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g)) { const d = []; let j = 0; for (const c of r[1].matchAll(/<c((?:\s[^>]*?)?)(?:\/>|>([\s\S]*?)<\/c>)/g)) { const ref = thuoc(c[1], 'r'); j = ref ? cot(ref) : j; const k = thuoc(c[1], 't'), n = c[2]?.match(/<v>([\s\S]*?)<\/v>/)?.[1]; d[j] = k === 's' ? st[+n] : k === 'inlineStr' ? chuT(c[2] || '') : n == null ? '' : k === 'str' ? giaiMa(n) : /^-?[\d.]+E[+-]?\d+$/i.test(n) ? String(Number(n)) : n; j++ } bang.push(Array.from(d, v => v ?? '')) }
    ra.push({ ten: giaiMa(thuoc(m[0], 'name') || ''), bang }) }
  return ra;
}
export function docCsv(s) { s = s.replace(/^\uFEFF/, ''); const d1 = s.slice(0, s.indexOf('\n') >>> 0), ng = [',', ';', '\t'].sort((a, b) => d1.split(b).length - d1.split(a).length)[0], ra = []; let o = '', r = [], q = false;
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '"') { if (s[i + 1] === '"') { o += '"'; i++ } else q = false } else o += c } else if (c === '"' && o === '') q = true; else if (c === ng) { r.push(o); o = '' } else if (c === '\n') { r.push(o.replace(/\r$/, '')); ra.push(r); r = []; o = '' } else o += c } if (o || r.length) { r.push(o); ra.push(r) } return ra }
export const docTep = async f => /\.xlsx$/i.test(f.name) ? docXlsx(await f.arrayBuffer()) : /\.(csv|tsv|txt)$/i.test(f.name) ? [{ ten: f.name, bang: docCsv(await f.text()) }] : Promise.reject(new Error('Chỉ nhận tệp .xlsx hoặc .csv.'));
