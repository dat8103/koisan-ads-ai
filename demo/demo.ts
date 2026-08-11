/**
 * Demo: một buổi sáng vận hành quảng cáo.
 *
 *   npm run demo
 *
 * Không gọi API kênh nào, không gọi mô hình AI. Toàn bộ là dữ liệu bịa đi qua
 * nhân nghiệp vụ.
 */

import {
  hopNhat, gopTheoNgay, doiSoatDoanhThu, tongHopTheoKenh, chuanHoaNgay,
  danhGiaDanhMuc, tienTietKiemUocTinh,
  chayAgent, phanBoNganSach, CONG_CU,
  mucAnhHuongVnd, capDuyetCanThiet, duocDuyet, duyet, danhDauDaThucThi,
  type MediaPlanItem, type ProposalRecord, type ToolCall, type ToolResult,
} from '../src/index.js';
import { DANH_MUC, DON_THAT, NOW, SO_LIEU_THO, TY_GIA } from './seed.js';

const h = (t: string) => console.log(`\n\x1b[1m\x1b[36m── ${t}\x1b[0m`);
const dim = (t: string) => `\x1b[2m${t}\x1b[0m`;
const ok = (t: string) => `\x1b[32m${t}\x1b[0m`;
const no = (t: string) => `\x1b[31m${t}\x1b[0m`;
const vnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`;

// ─────────────────────────────────────────────────────────────
h('1. Hợp nhất số liệu từ 5 kênh');
console.log('Mỗi kênh có tiền tệ và múi giờ báo cáo riêng:\n');
console.log('kênh      mã       ngày kênh báo  múi giờ  chi tiêu       → ngày doanh nghiệp');
for (const r of SO_LIEU_THO) {
  const ngayChuan = chuanHoaNgay(r.reportDate, r.reportTzOffset);
  const doi = ngayChuan !== r.reportDate;
  console.log(
    `${r.channel.padEnd(9)} ${r.externalAdId.padEnd(8)} ${r.reportDate}     ${String(r.reportTzOffset).padStart(4)}   ${(r.spend.toLocaleString('vi-VN') + ' ' + r.currency).padEnd(14)} ${doi ? no(ngayChuan) : ngayChuan}`
  );
}
console.log(dim('\n"Ngày" của Meta chốt theo múi giờ tài khoản quảng cáo, không phải múi giờ doanh'));
console.log(dim('nghiệp. Không quy đổi thì số liệu thứ Hai của kênh này lẫn vào Chủ nhật của kênh kia.'));

const unified = gopTheoNgay(SO_LIEU_THO.map((r) => hopNhat(r, TY_GIA)));
console.log(`\n${SO_LIEU_THO.length} dòng thô → ${unified.length} dòng đã hợp nhất về VND và múi giờ +7`);

console.log('\nĐồng bộ lại cùng khoảng ngày:');
const lai = gopTheoNgay([...unified, ...SO_LIEU_THO.map((r) => hopNhat(r, TY_GIA))]);
console.log(`  ${lai.length} dòng — ${ok('không nhân đôi')} ${dim('(dòng sau ghi đè, không cộng dồn)')}`);

// ─────────────────────────────────────────────────────────────
h('2. Đối soát — mọi kênh đều báo cáo đẹp về chính mình');
console.log('kênh      kênh tự báo        đối soát thật      hệ số thổi phồng');
for (const d of doiSoatDoanhThu(unified, DON_THAT)) {
  const hs = d.heSoThoiPhong;
  const mau = hs === null ? dim : hs > 1.5 ? no : hs > 1.15 ? ((s: string) => `\x1b[33m${s}\x1b[0m`) : ok;
  console.log(
    `${d.channel.padEnd(9)} ${vnd(d.revenueKenhBao).padStart(16)}  ${vnd(d.revenueThat).padStart(16)}   ${mau(hs === null ? '—' : `×${hs}`)}`
  );
}
console.log(dim('\nHệ số > 1 vì nhiều kênh cùng nhận công cho một đơn. Con số đó không phải để'));
console.log(dim('"bắt lỗi" kênh — nó là hệ số hiệu chỉnh để so sánh các kênh một cách công bằng.'));

console.log('\nTổng hợp theo kênh:');
console.log('kênh      chi tiêu          doanh thu        ROAS   CPA');
for (const t of tongHopTheoKenh(unified)) {
  console.log(
    `${t.channel.padEnd(9)} ${vnd(t.spendVnd).padStart(15)}  ${vnd(t.revenueVnd).padStart(15)}  ${String(t.roas ?? '—').padStart(5)}  ${t.cpa === null ? '—' : vnd(t.cpa)}`
  );
}

// ─────────────────────────────────────────────────────────────
h('3. Bộ luật tối ưu — chỉ đề xuất, không tự làm');
const deXuat = danhGiaDanhMuc(DANH_MUC);
const theoId = new Map(DANH_MUC.map((a) => [a.adId, a]));

for (const p of deXuat) {
  const a = theoId.get(p.adId)!;
  const mau = p.action === 'pause' ? no : p.action === 'scale' ? ok : p.action === 'reduce' ? ((s: string) => `\x1b[33m${s}\x1b[0m`) : dim;
  console.log(`\n${mau(p.action.toUpperCase().padEnd(7))} ${a.name}`);
  console.log(`        ${dim(p.reason)}`);
  console.log(`        ${dim(`luật ${p.ruleId} · ${p.evidence.slice(0, 4).map((e) => `${e.metric} ${e.value}`).join(' · ')}`)}`);
}

console.log(`\nNếu duyệt hết đề xuất tắt và giảm: tiết kiệm ${ok(vnd(tienTietKiemUocTinh(DANH_MUC, deXuat)))}/ngày`);
console.log(dim('\nBộ luật chứ không phải mô hình học máy: người duyệt phải HIỂU ĐƯỢC vì sao hệ thống'));
console.log(dim('bảo tắt một quảng cáo đang tiêu tiền. "Mô hình chấm 0,3 điểm" không phải câu trả lời.'));

// ─────────────────────────────────────────────────────────────
h('4. AI agent — không cho mô hình có cơ hội bịa số');
console.log(`Bộ công cụ agent được dùng (toàn bộ ${ok('chỉ đọc')}):`);
for (const t of CONG_CU) console.log(`  ${t.name.padEnd(22)} ${dim(t.description.slice(0, 62))}`);

const duLieuKenh = tongHopTheoKenh(unified).map((t) => ({
  channel: t.channel, spendVnd: t.spendVnd, revenueVnd: t.revenueVnd, roas: t.roas, cpa: t.cpa,
}));

const chayCongCu = async (c: ToolCall): Promise<ToolResult> => ({ tool: c.tool, ok: true, data: duLieuKenh });

// Lượt 1: agent kết luận ngay mà chưa tra cứu gì.
const luot1 = await chayAgent(
  [{ tool: 'get_brand_dna', args: {} }],
  chayCongCu,
  async () => [{ channel: 'meta', budgetShare: 1, rationale: 'Meta luôn hiệu quả nhất', citedMetrics: [] }]
);
console.log(`\nLượt 1 — agent kết luận ngay: ${no('BỊ CHẶN')}`);
console.log(`  ${dim(luot1.kiemDinh.loi[0])}`);

// Lượt 2: tra đủ nhưng dẫn một chỉ số không có thật.
const traDu: ToolCall[] = [
  { tool: 'get_channel_summary', args: { from: '2026-03-01', to: '2026-03-10' } },
  { tool: 'get_ad_performance', args: { from: '2026-03-01', to: '2026-03-10' } },
];
const luot2 = await chayAgent(traDu, chayCongCu, async () => [
  { channel: 'shopee', budgetShare: 0.6, rationale: 'ROAS tốt nhất', citedMetrics: ['shopee.roas'] },
  { channel: 'meta', budgetShare: 0.4, rationale: 'Tỷ lệ chuyển đổi tuần trước cao', citedMetrics: ['meta.conversion_rate_tuan_truoc'] },
]);
console.log(`\nLượt 2 — tra đủ nhưng dẫn chỉ số không có trong dữ liệu: ${no('BỊ CHẶN')}`);
console.log(`  ${dim(luot2.kiemDinh.loi[0])}`);

// Lượt 3: tra đủ, dẫn nguồn đúng.
const keHoachTot: MediaPlanItem[] = [
  { channel: 'shopee', budgetShare: 0.45, rationale: 'ROAS cao nhất trong 5 kênh', citedMetrics: ['shopee.roas', 'shopee.spendVnd'] },
  { channel: 'meta', budgetShare: 0.35, rationale: 'Quy mô lớn, ROAS vẫn trên ngưỡng', citedMetrics: ['meta.roas'] },
  { channel: 'tiktok', budgetShare: 0.2, rationale: 'Giữ để thử nghiệm nhóm khách trẻ', citedMetrics: ['tiktok.roas'] },
];
const luot3 = await chayAgent(traDu, chayCongCu, async () => keHoachTot);
console.log(`\nLượt 3 — tra đủ, dẫn nguồn đúng: ${luot3.chapNhan ? ok('CHẤP NHẬN') : no('BỊ CHẶN')}`);
for (const w of luot3.kiemDinh.canhBao) console.log(`  ${dim('cảnh báo: ' + w)}`);

console.log('\nPhân bổ ngân sách 100 triệu theo kế hoạch:');
for (const b of phanBoNganSach(luot3.keHoach, 100_000_000)) {
  console.log(`  ${b.channel.padEnd(9)} ${vnd(b.vnd).padStart(15)}`);
}
console.log(dim('\nCách sửa không phải là dặn "đừng bịa số" — mà là không cho mô hình có cơ hội bịa:'));
console.log(dim('cấp công cụ tra số liệu thật, rồi TỪ CHỐI mọi đề xuất không dẫn được nguồn.'));

// ─────────────────────────────────────────────────────────────
h('5. Quy trình duyệt — con người quyết định');
const hoSo: ProposalRecord[] = deXuat
  .filter((p) => p.action !== 'keep')
  .map((p, i) => ({ ...p, id: `P${i + 1}`, status: 'pending' as const, createdAt: NOW.toISOString() }));

console.log('đề xuất                          ảnh hưởng/ngày    cấp duyệt cần thiết');
for (const r of hoSo) {
  const a = theoId.get(r.adId)!;
  const anhHuong = mucAnhHuongVnd(r, a.dailyBudgetVnd);
  console.log(`${(r.action + ' ' + a.name).slice(0, 32).padEnd(33)} ${vnd(anhHuong).padStart(14)}    ${capDuyetCanThiet(anhHuong).vai_tro}`);
}

const nv = { userId: 'u-nv', vai_tro: 'nhan_vien_ads' };
const gd = { userId: 'u-gd', vai_tro: 'giam_doc' };
const lon = hoSo.find((r) => mucAnhHuongVnd(r, theoId.get(r.adId)!.dailyBudgetVnd) > 1_000_000);

if (lon) {
  const ns = theoId.get(lon.adId)!.dailyBudgetVnd;
  const thu = duocDuyet(lon, nv, ns);
  console.log(`\nNhân viên duyệt đề xuất ${vnd(mucAnhHuongVnd(lon, ns))}: ${no('bị chặn')}`);
  console.log(`  ${dim(thu.lyDo ?? '')} → cần ${thu.capCanThiet}`);

  const daDuyet = duyet(lon, gd, ns, NOW, 'Đồng ý, theo dõi 3 ngày');
  console.log(`Giám đốc duyệt: ${ok(daDuyet.status)} ${dim(`bởi ${daDuyet.reviewedBy}`)}`);
  console.log(`Đẩy lên kênh: ${ok(danhDauDaThucThi(daDuyet, NOW).status)}`);
}

const chuaDuyet = hoSo[0];
try {
  danhDauDaThucThi(chuaDuyet, NOW);
  console.log(no('\nLỌT: đề xuất chưa duyệt đã lên kênh'));
} catch (e) {
  console.log(`\nThử đẩy thẳng đề xuất chưa duyệt lên kênh: ${ok('bị chặn')}`);
  console.log(`  ${dim((e as Error).message)}`);
}

console.log(dim('\nLý do không phải vì mô hình yếu — mà là TRÁCH NHIỆM: khi một quyết định làm mất'));
console.log(dim('tiền, phải có người chịu trách nhiệm và giải thích được. Hệ thống tự tiêu tiền'));
console.log(dim('không cho ai câu trả lời đó.'));

console.log('\n\x1b[2mMọi số liệu quảng cáo trong demo là bịa.\x1b[0m\n');
