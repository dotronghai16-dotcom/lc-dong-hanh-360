// ĐỌC TỆP: nhận tiêu đề cột của tệp thật, đổi về cột chuẩn cho Data Hub. Dùng chung cho trình duyệt và kiểm thử.
export const bo = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const trong = v => v == null || /^(\s*|–|-|null|không)$/i.test(String(v).trim());
const chu = v => trong(v) ? '' : String(v).trim();
export const so = v => { const m = chu(v).replace(/\s/g, '').match(/^-?\d+(?:[.,]\d+)?/); return m ? Number(m[0].replace(',', '.')) : null };
export const tien = v => { const s = chu(v).replace(/[^\d,.-]/g, ''); if (!s) return ''; const t = /^\-?\d{1,3}([.,]\d{3})+$/.test(s) ? s.replace(/[.,]/g, '') : s.replace(',', '.'); return Number.isFinite(Number(t)) ? String(Number(t)) : 'sai' };
const hop = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : 'sai' };
export const ngay = v => {
  if (trong(v)) return '';
  if (v instanceof Date) return new Date(v.getTime() - v.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const s = String(v).trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return hop(+m[1], +m[2], +m[3]);
  if ((m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?!\d)/))) return hop(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  if (/^\d{5}(\.\d+)?$/.test(s) && +s > 30000 && +s < 60000) return new Date(Math.round((Math.floor(+s) - 25569) * 864e5)).toISOString().slice(0, 10);
  return 'sai';
};
const shop = v => chu(v).replace(/\.0$/, '').match(/\d{5}/)?.[0] || chu(v);
const sdt = v => { const s = chu(v).replace(/\.0$/, ''); return s };
// "Hô hấp (27) + Mũi – Xoang (3)" hoặc "N-Tiêu hóa (mẹ & bé) (1 lần/10 SP)"
export const nhomCon = v => trong(v) ? [] : String(v).split(/\s\+\s/).map(x => { const m = x.trim().match(/^(.*?)\s*\((\d+)(?:\s*lần[^)]*)?\)$/); return m ? { t: m[1].trim(), l: +m[2] } : { t: x.trim(), l: 1 } }).filter(x => x.t);
// "Tăng huyết áp (ngưng ~8 tháng), Suy giáp (ngưng ~9 tháng)"
export const nhomNgung = v => trong(v) ? [] : [...String(v).matchAll(/([^,()]+(?:\([^()]*\))?[^,()]*?)\s*\(ngưng\s*~?\s*(\d+)\s*tháng\)/gi)].map(m => ({ t: m[1].trim(), th: +m[2] })).filter(x => x.t);
// "TÊN SP ×7 · ~32n · trễ 21n · ✅mã ưu đãi | TÊN KHÁC ×2": chỉ lấy món có nhịp và có hạn. dk = ngày dự kiến mua lại.
export const nhipMon = (v, chot) => trong(v) || !/^\d{4}-\d\d-\d\d$/.test(chot || '') ? [] : String(v).split(/\s*\|\s*/).map(x => { const t = x.match(/^(.*?)\s*[×x]\s*(\d+)(?:\s*·|\s*$)/i), ck = x.match(/~\s*(\d+)\s*n/i), h = x.match(/(trễ|còn)\s*(\d+)\s*n/i); if (!t || !ck || !h || !+ck[1]) return null;
  return { t: t[1].trim(), l: +t[2], ck: +ck[1], dk: new Date(Date.parse(chot) + (/còn/i.test(h[1]) ? 1 : -1) * h[2] * 864e5).toISOString().slice(0, 10) } }).filter(x => x?.t);
// Đủ mọi món trong cột đó, kể cả món mua một lần hoặc chưa có nhịp: để biết khách có nhu cầu gì. Cột trống thì lấy món gần nhất.
export const tatCaMon = (v, chot, gan = '', lan = 1) => { const co = nhipMon(v, chot), ds = trong(v) ? [] : String(v).split(/\s*\|\s*/).map(x => { const t = x.match(/^(.*?)\s*×\s*(\d+)/) || x.match(/^([^·]+)/); if (!t?.[1].trim()) return null; const ten = t[1].trim(), l = +(t[2] || 1), n = co.find(y => y.t === ten && y.l === l); return { t: ten, l, ...(n ? { ck: n.ck, dk: n.dk } : {}) } }).filter(Boolean); return ds.length || !gan ? ds : [{ t: gan, l: lan || 1 }] };
const muaNhieu = v => { const s = bo(v); return s.includes('gia dinh') ? 'GIA_DINH' : s.includes('nhieu shop') ? 'NHIEU_SHOP' : '' };
const trangThai = v => { const s = bo(v); if (s.includes('roi long chau')) return { tt_nguon: 'ROI' }; if (s.includes('ngoai kv')) return { tt_nguon: 'NGOAI_KV', noi_mua: 'NGOAI' };
  if (s.includes('chuyen sang shop')) return { tt_nguon: 'CHUYEN_SHOP', noi_mua: 'KV', shop_moi: s.match(/\d{5}/)?.[0] || '' }; if (s.includes('cham quay lai')) return { tt_nguon: 'CHAM', noi_mua: 'PT' }; if (s.includes('gan bo')) return { tt_nguon: 'GAN_BO', noi_mua: 'PT' }; return {} };
// "80711 (37) · 81901 (23)" → { 80711: 37, 81901: 23 }
const shopMua = v => { const m = [...chu(v).matchAll(/(\d{5})\s*\((\d+)\)/g)]; return m.length ? Object.fromEntries(m.map(x => [x[1], +x[2]])) : null };
const tiem = v => { const s = bo(v); return s.startsWith('da tiem') ? 'DA_TIEM' : s.startsWith('dat coc') ? 'DA_COC' : s ? 'KHONG_RO' : '' };

// Bí danh tiêu đề → cột chuẩn cho ba loại tệp dạng dòng
const COT = {
  DON_THUOC: { ma_kh: ['ma kh', 'ma khach hang', 'ma khach'], ma_shop: ['ma shop', 'shop', 'ma shop pt'], ho_ten: ['ten kh', 'ho ten', 'ten khach hang', 'ho ten kh'], sdt: ['sdt', 'so dien thoai', 'dien thoai', 'sdt kh', 'so dt'], ngay_sinh: ['ngay sinh'], gioi_tinh: ['gioi tinh'], ma_don: ['ma don', 'ma don hang', 'so hoa don', 'ma hoa don', 'so don hang'], ngay: ['ngay mua', 'ngay', 'ngay ban', 'ngay hoan tat'], san_pham: ['san pham', 'ten sp', 'ten san pham', 'thuoc'], nhom: ['nhom', 'nhom khach', 'nhom hang'], nhom_con: ['nhom con', 'nhom benh', 'nganh hang'], so_luong: ['so luong', 'sl'], so_ngay: ['so ngay dung', 'so ngay'], gia_tri: ['gia tri don', 'gia tri', 'thanh tien', 'doanh thu'] },
  NHIP_THUOC: { ma_kh: ['ma kh', 'ma khach hang'], ma_shop: ['ma shop', 'shop'], ho_ten: ['ten kh', 'ho ten'], sdt: ['sdt', 'so dien thoai'], nhom_benh: ['nhom benh'], so_lan: ['lan mua 2026', 'so lan mua', 'lan mua'], mua_dau: ['mua dau'], mua_cuoi: ['mua gan nhat', 'don gan nhat'], chu_ky: ['chu ky tb ngay', 'chu ky tv', 'chu ky tv ngay'] },
  TIEM: { ma_kh: ['ma kh', 'lcv id', 'ma khach hang'], ma_shop: ['ma shop tttc', 'ma shop', 'shop', 'tttc'], ho_ten: ['ten kh', 'nguoi lien he', 'ho ten'], sdt: ['sdt', 'so dien thoai'], nguoi_tiem: ['nguoi tiem', 'ten be', 'ho ten be'], ns_nguoi_tiem: ['ngay sinh nguoi tiem', 'ngay sinh be'], quan_he: ['quan he'], vaccine: ['vaccine', 'vac xin'], mui: ['mui', 'mui so'], ngay_tiem: ['ngay tiem gan nhat', 'ngay tiem'], ngay_hen: ['ngay hen'], goi: ['loai goi', 'goi'], mui_con: ['con lai', 'mui con lai'], thanh_toan: ['thanh toan'] }
};
const NHOM = { 'man tinh': 'MAN_TINH', 'cat lieu': 'CAT_LIEU', bau: 'BAU_NHI', nhi: 'BAU_NHI', 'bau nhi': 'BAU_NHI', hot: 'HOT', 'hang hot': 'HOT' };

export function nhanDang(dau) {
  const h = dau.map(bo), co = x => h.includes(bo(x));
  const tim = (...ds) => { for (const d of ds) { const i = h.indexOf(bo(d)); if (i >= 0) return i } return -1 };
  const tep = (nhom, m) => ({ loai: 'TEP_KHACH', nhom, cot: { sdt: tim('SĐT'), ho_ten: tim('Tên KH'), ma_he_thong: tim('Mã KH'), ma_shop: tim('Mã shop PT', 'Mã shop', 'Shop'), tt: tim('Trạng thái giữ chân'), vang: tim('Số ngày vắng (mọi SP)', 'Số ngày vắng', 'Số ngày từ lần mua'),
    mua_nt: tim('Mua NT gần nhất (13 shop)'), mua_lc: tim('Mua LC gần nhất (toàn chuỗi)', 'Mua gần nhất toàn chuỗi LC'), lan_nt: tim('Tổng lần mua NT'), ql: tim('Tỷ lệ quay lại'), hot_pt: tim('Tỷ trọng HOT'), km_pt: tim('Tỷ lệ đơn có CTKM', 'Tỷ lệ đơn KM'),
    tiem: tim('Tình trạng tiêm'), coc: tim('🟡 Đặt cọc – chưa tiêm', 'Đặt cọc chưa tiêm'), shops: tim('Các shop đã mua (số lần)', 'Các shop đã mua'), vaccine: tim('✅ Mũi đã tiêm', 'Mũi đã tiêm'), hen: tim('Lịch hẹn tiêm'), co_hoi_vx: tim('Cơ hội vaccine (bản thân chưa tiêm)', 'Định hướng vaccine', 'Cơ hội vaccine (tối đa 5)', 'Cơ hội vaccine'),
    nv: tim('NV phụ trách'), ds: tim('Có trong DS'), ngung: tim('Nhóm đã ngưng mua'), mat_do: tim('Nhãn mật độ'), tin: tim('Độ tin cậy'), sp_nhip: tim('SP HOT mua nhiều (top 3)'), ...m } });
  if (co('SĐT') || co('Tên KH')) {
    if (tim('Nhóm HOT chính') >= 0) return tep('HOT', { con1: tim('Nhóm HOT chính'), so_lan: tim('Số lần mua HOT'), sp: tim('SP HOT gần nhất'), cuoi: tim('SP HOT gần nhất') });
    if (tim('Bầu–Nhi: nhóm SKU (lần/SL)') >= 0) return tep('BAU_NHI', { con: tim('Bầu–Nhi: nhóm SKU (lần/SL)'), so_lan: tim('Số lần mua Bầu–Nhi'), cuoi: tim('Mua Bầu–Nhi gần nhất', 'Mua gần nhất'), chu_ky: tim('Chu kỳ quay lại TV (ngày)') });
    if (tim('Nhóm cắt liều (số lần)', 'Nhóm cắt liều đã mua (số lần)') >= 0) return tep('CAT_LIEU', { con: tim('Nhóm cắt liều (số lần)', 'Nhóm cắt liều đã mua (số lần)'), so_lan: tim('Số lần mua CL'), cuoi: tim('Mua CL gần nhất', 'Ngày mua gần nhất'), chu_ky: tim('Chu kỳ quay lại NT (ngày)'), sp: tim('Liều gần nhất') });
    if (tim('Nhóm bệnh (số lần)') >= 0) return tep('MAN_TINH', { con: tim('Nhóm bệnh (số lần)'), so_lan: tim('Số lần mua MT'), cuoi: tim('Mua MT gần nhất', 'Mua gần nhất'), chu_ky: tim('Chu kỳ nhóm bệnh (ngày)', 'Chu kỳ TV (ngày)'), sp: tim('Thuốc gần nhất'), toi_han: tim('Nhóm tới hạn sớm nhất'), du_kien: tim('Dự kiến mua lại') });
  }
  let tot = null;
  for (const [loai, ds] of Object.entries(COT)) { const cot = {}; for (const [k, bd] of Object.entries(ds)) { const i = h.findIndex((x, i) => bd.includes(x) && !Object.values(cot).includes(i)); if (i >= 0) cot[k] = i }
    const thieu = thieuCot(loai, cot), diem = Object.keys(cot).length - thieu.length * 5; if (!tot || diem > tot.diem) tot = { loai, cot, thieu, diem } }
  return tot;
}
// Tên cột bằng tiếng thường, để màn Tải tệp cho người dùng tự ghép khi app không nhận ra.
export const TEN_COT = { sdt: 'Số điện thoại', ma_kh: 'Mã khách hàng', ho_ten: 'Tên khách', ma_shop: 'Shop', ngay: 'Ngày mua', san_pham: 'Tên hàng', nhom: 'Nhóm hàng', nhom_con: 'Nhóm bệnh hoặc ngành hàng', ma_don: 'Mã đơn', so_ngay: 'Số ngày dùng thuốc', gia_tri: 'Giá trị đơn' };
export const thieuCot = (loai, c) => { const co = k => c[k] != null && c[k] !== -1, t = []; if (loai === 'DON_THUOC') { if (!co('ma_kh') && !co('sdt')) t.push('sdt'); for (const k of ['ma_shop', 'ngay', 'san_pham']) if (!co(k)) t.push(k) }
  if (loai === 'NHIP_THUOC') { if (!co('ma_kh') && !co('sdt')) t.push('sdt'); for (const k of ['ma_shop', 'nhom_benh', 'so_lan', 'mua_cuoi']) if (!co(k)) t.push(k) } if (loai === 'TIEM') { for (const k of ['ma_kh', 'ma_shop']) if (!co(k)) t.push(k); if (!co('vaccine') && !co('goi')) t.push('vaccine') } return t };
const nhanDangDon = dau => { const h = dau.map(bo), cot = {}; for (const [k, bd] of Object.entries(COT.DON_THUOC)) { const i = h.findIndex((x, i) => bd.includes(x) && !Object.values(cot).includes(i)); if (i >= 0) cot[k] = i } return cot };
export const dauVet = dau => dau.map(bo).join('|');
// Dòng bị đẩy cột: ghép nhiều shop vào một trang, có đoạn dán thiếu cột Mã shop ở đầu nên mã shop rơi vào giữa. Chỉ sửa khi chắc: ô Mã shop không phải mã shop,
// SĐT vẫn đúng cột, và giữa hai cột đó có đúng một ô là mã 5 số. Có hai ô (thêm mã nhân viên) thì theo vị trí mà các dòng lệch khác trong trang cùng chỉ ra. Không chắc thì để nguyên, app báo dòng lỗi.
const la5 = v => /^\d{5}(\.0)?$/.test(chu(v)), laSdt = v => /^(0|84)?[1-9]\d{8}$/.test(chu(v).replace(/\.0$/, '').replace(/[^\d]/g, ''));
const oMa = (r, a, b) => { const j = []; if (a >= 0 && b > a + 1 && !trong(r[a]) && !/\d{5}/.test(chu(r[a])) && laSdt(r[b])) for (let i = a + 1; i < b; i++) if (la5(r[i])) j.push(i); return j };
const xepCot = (r, a, j) => [...r.slice(0, a), r[j], ...r.slice(a, j), ...r.slice(j + 1)];
// Dòng tiêu đề không phải lúc nào cũng là dòng 1: chọn dòng nhận ra nhiều cột nhất trong 8 dòng đầu.
// nho: cách ghép cột người dùng đã chọn lần trước, theo dấu vết tiêu đề. { cot: { san_pham: 3 }, chung: { ma_shop: '80711', nhom: 'MAN_TINH' } }
export function docBang(bang, ngayChot, nho = {}) {
  let t = null, r0 = 0;
  for (let i = 0; i < Math.min(8, bang.length); i++) { const g = nho[dauVet((bang[i] || []).map(x => x ?? ''))]; if (g) { t = { loai: 'DON_THUOC', cot: g.cot, chung: g.chung, d: 200, thieu: thieuCot('DON_THUOC', { ...g.cot, ...g.chung }) }; r0 = i; break }
    const n = nhanDang((bang[i] || []).map(x => x ?? '')); const d = n.loai === 'TEP_KHACH' ? 100 : n.thieu.length ? n.diem - 100 : n.diem; if (!t || d > t.d) { t = { ...n, d }; r0 = i } }
  if (!t || t.thieu?.length) { let dong = 0; for (let i = 0; i < Math.min(8, bang.length); i++) if ((bang[i] || []).filter(x => !trong(x)).length > (bang[dong] || []).filter(x => !trong(x)).length) dong = i; const r = t && Object.keys(t.cot).length > 2 ? r0 : dong; const don = nhanDangDon(bang[r] || []);
    return { loi: 'App chưa hiểu tệp này, chưa thấy cột: ' + thieuCot('DON_THUOC', don).map(k => TEN_COT[k].toLowerCase()).join(', '), rows: [], ghep: { r0: r, dau: (bang[r] || []).map(x => chu(x)), mau: (bang[r + 1] || []).map(x => chu(x)), cot: don } } }
  let sua = 0; const viTri = t.loai === 'TEP_KHACH' ? [...new Set(bang.slice(r0 + 1).map(r => oMa(r || [], t.cot.ma_shop, t.cot.sdt)).filter(j => j.length === 1).map(j => j[0]))] : []; const rows = [], lay = (r, i) => i == null || i < 0 ? null : r[i]; const tuDat = t.loai === 'DON_THUOC' && (t.cot.ma_don == null || t.cot.ma_don < 0);
  for (let r of bang.slice(r0 + 1)) {
    if (!r || r.every(trong)) continue; let o;
    if (t.loai === 'TEP_KHACH') { const ds = oMa(r, t.cot.ma_shop, t.cot.sdt), j = ds.length === 1 ? ds[0] : viTri.length === 1 && ds.includes(viTri[0]) ? viTri[0] : -1; if (j > 0) r = xepCot(r, t.cot.ma_shop, j), sua++ }
    if (t.loai === 'TEP_KHACH') { const c = t.cot, ql = chu(lay(r, c.ql)).match(/(\d+)\s*\/\s*(\d+)/), tt = trangThai(lay(r, c.tt)); let con = c.con >= 0 ? nhomCon(lay(r, c.con)) : [];
      const sl = so(lay(r, c.so_lan)); if (c.con1 >= 0 && chu(lay(r, c.con1))) con = [{ t: chu(lay(r, c.con1)), l: sl || 1 }];
      o = { nhom: t.nhom, ngay_chot: ngayChot, sdt: sdt(lay(r, c.sdt)), ho_ten: chu(lay(r, c.ho_ten)), ma_he_thong: chu(lay(r, c.ma_he_thong)), ma_shop: shop(lay(r, c.ma_shop)), ...tt, vang: so(lay(r, c.vang)), mua_nt: ngay(lay(r, c.mua_nt)), mua_lc: ngay(lay(r, c.mua_lc)), lan_nt: so(lay(r, c.lan_nt)), thang_mua: ql ? +ql[1] : null, thang_td: ql ? +ql[2] : null, hot_pt: so(lay(r, c.hot_pt)), km_pt: so(lay(r, c.km_pt)),
        tiem: tiem(lay(r, c.tiem)), coc: chu(lay(r, c.coc)).slice(0, 500), shop_mua: shopMua(lay(r, c.shops)), vaccine: chu(lay(r, c.vaccine)), hen_tiem: ngay(lay(r, c.hen)), co_hoi_vx: chu(lay(r, c.co_hoi_vx)), con, so_lan: sl, mua_cuoi: ngay(lay(r, c.cuoi)), chu_ky: so(lay(r, c.chu_ky)), san_pham: chu(lay(r, c.sp)).replace(/\s*\(\d{1,2}\/\d{1,2}\/\d{2,4}\)$/, ''), con_toi_han: chu(lay(r, c.toi_han)), chu_ky_con: t.nhom === 'MAN_TINH' ? so(lay(r, c.chu_ky)) : null, du_kien: ngay(lay(r, c.du_kien)),
        nv: chu(lay(r, c.nv)), ds: chu(lay(r, c.ds)), ngung: nhomNgung(lay(r, c.ngung)), mua_nhieu: muaNhieu(lay(r, c.mat_do)), so_bo: bo(lay(r, c.tin)).startsWith('so bo') ? '1' : '', sp: nhipMon(lay(r, c.sp_nhip), ngayChot), ...(t.nhom === 'HOT' ? { mon: tatCaMon(lay(r, c.sp_nhip), ngayChot, chu(lay(r, c.sp)).replace(/\s*\(\d{1,2}\/\d{1,2}\/\d{2,4}\)$/, ''), sl) } : {}) };
    } else { o = {}; for (const [k, i] of Object.entries(t.cot)) { const v = lay(r, i); o[k] = /^(ngay|ngay_sinh|ns_nguoi_tiem|mua_dau|mua_cuoi|ngay_tiem|ngay_hen)$/.test(k) ? ngay(v) : k === 'ma_shop' ? shop(v) : k === 'gia_tri' ? tien(v) : /^(so_luong|so_ngay|so_lan|chu_ky|mui|mui_con)$/.test(k) ? String(so(v) ?? '') : k === 'nhom' ? NHOM[bo(v)] || chu(v) : chu(v) } }
    if (t.chung) for (const [k, v] of Object.entries(t.chung)) o[k] ||= v;
    // tệp không có mã đơn: mỗi khách, mỗi shop, mỗi ngày là một lần mua. Nhờ vậy tải chồng tệp vẫn không nhân đôi.
    if (tuDat && (o.ma_kh || o.sdt) && o.ngay) o.ma_don = `TU-${o.ma_shop}-${o.ma_kh || o.sdt}-${o.ngay}`;
    for (const k in o) if (o[k] === null || o[k] === '' || Array.isArray(o[k]) && !o[k].length) delete o[k]; else if (typeof o[k] === 'number') o[k] = String(o[k]);
    rows.push(o);
  }
  return { loai: t.loai, nhom: t.nhom, cot: t.cot, rows, tuDat, sua };
}
// Cắt phần theo ranh giới đơn hàng để một đơn không bị xẻ đôi.
export function cat(rows, n) { const ra = []; let i = 0; while (i < rows.length) { let j = Math.min(i + n, rows.length); while (j < rows.length && j < i + n + 300 && rows[j].ma_don && rows[j].ma_don === rows[j - 1].ma_don) j++; ra.push(rows.slice(i, j)); i = j } return ra }
