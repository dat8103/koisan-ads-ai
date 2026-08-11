import { describe, it, expect, vi } from 'vitest';
import {
  kiemDinhLoiGoi, daTraCuuDu, kiemDinhKeHoach, chiSoCoThatTu, chayAgent,
  phanBoNganSach, CONG_CU, CONG_CU_BAT_BUOC,
} from '../src/agent.js';
import type { MediaPlanItem, ToolCall, ToolResult } from '../src/types.js';

const kq = (tool: ToolResult['tool'], ok = true, data?: unknown): ToolResult => ({ tool, ok, data });

const duLieuKenh = [
  { channel: 'meta', spendVnd: 10_000_000, revenueVnd: 40_000_000, roas: 4 },
  { channel: 'tiktok', spendVnd: 5_000_000, revenueVnd: 8_000_000, roas: 1.6 },
];

const plan = (over: Partial<MediaPlanItem>[] = []): MediaPlanItem[] =>
  over.length ? (over as MediaPlanItem[]) : [
    { channel: 'meta', budgetShare: 0.7, rationale: 'ROAS cao nhất', citedMetrics: ['meta.roas'] },
    { channel: 'tiktok', budgetShare: 0.3, rationale: 'Giữ để thử nghiệm', citedMetrics: ['tiktok.roas'] },
  ];

describe('bộ công cụ chỉ đọc', () => {
  it('không có công cụ nào thay đổi trạng thái hệ thống', () => {
    const tenXau = /update|create|delete|set_|pause|scale|post|publish/i;
    for (const t of CONG_CU) expect(t.name, t.name).not.toMatch(tenXau);
  });

  it('mọi công cụ đều có mô tả', () => {
    for (const t of CONG_CU) expect(t.description.length).toBeGreaterThan(20);
  });
});

describe('kiemDinhLoiGoi', () => {
  it('công cụ không tồn tại bị từ chối', () => {
    const r = kiemDinhLoiGoi({ tool: 'xoa_het' as never, args: {} });
    expect(r.hopLe).toBe(false);
  });

  it('thiếu tham số bắt buộc bị từ chối', () => {
    const r = kiemDinhLoiGoi({ tool: 'get_ad_performance', args: { from: '2026-03-01' } });
    expect(r.hopLe).toBe(false);
    expect(r.loi).toContain('to');
  });

  it('tham số rỗng cũng tính là thiếu', () => {
    expect(kiemDinhLoiGoi({ tool: 'get_ad_performance', args: { from: '', to: '' } }).hopLe).toBe(false);
  });

  it('công cụ không cần tham số thì gọi trực tiếp được', () => {
    expect(kiemDinhLoiGoi({ tool: 'get_brand_dna', args: {} }).hopLe).toBe(true);
  });
});

describe('daTraCuuDu — chốt chặn chống nội dung suy đoán', () => {
  it('chưa gọi gì thì chưa đủ', () => {
    expect(daTraCuuDu([]).du).toBe(false);
  });

  it('gọi đủ công cụ bắt buộc thì đủ', () => {
    expect(daTraCuuDu(CONG_CU_BAT_BUOC.map((t) => kq(t))).du).toBe(true);
  });

  it('gọi nhưng LỖI thì cũng như chưa gọi — vẫn không có số liệu trong tay', () => {
    const r = daTraCuuDu([kq('get_channel_summary', false), kq('get_ad_performance')]);
    expect(r.du).toBe(false);
    expect(r.thieu).toContain('get_channel_summary');
  });
});

describe('kiemDinhKeHoach', () => {
  const coThat = ['meta.roas', 'tiktok.roas', 'meta.spendVnd'];

  it('kế hoạch chuẩn thì hợp lệ', () => {
    expect(kiemDinhKeHoach(plan(), coThat).hopLe).toBe(true);
  });

  it('kế hoạch rỗng bị từ chối', () => {
    expect(kiemDinhKeHoach([], coThat).hopLe).toBe(false);
  });

  it('tổng tỷ trọng khác 1 bị từ chối', () => {
    const r = kiemDinhKeHoach(plan([
      { channel: 'meta', budgetShare: 0.5, rationale: 'x', citedMetrics: ['meta.roas'] },
    ]), coThat);
    expect(r.loi[0]).toContain('Tổng tỷ trọng');
  });

  it('KHÔNG dẫn nguồn thì bị chặn — đề xuất suy đoán', () => {
    const r = kiemDinhKeHoach([
      { channel: 'meta', budgetShare: 1, rationale: 'Cảm thấy Meta hiệu quả', citedMetrics: [] },
    ], coThat);
    expect(r.hopLe).toBe(false);
    expect(r.loi[0]).toContain('suy đoán');
  });

  it('dẫn chỉ số KHÔNG có trong dữ liệu đã tra thì bị chặn', () => {
    const r = kiemDinhKeHoach([
      { channel: 'meta', budgetShare: 1, rationale: 'x', citedMetrics: ['meta.conversion_rate_tuan_truoc'] },
    ], coThat);
    expect(r.hopLe).toBe(false);
    expect(r.loi[0]).toContain('không có trong dữ liệu đã tra');
  });

  it('thiếu lý do bị chặn', () => {
    const r = kiemDinhKeHoach([
      { channel: 'meta', budgetShare: 1, rationale: '  ', citedMetrics: ['meta.roas'] },
    ], coThat);
    expect(r.loi.some((l) => l.includes('không có lý do'))).toBe(true);
  });

  it('kênh trùng bị chặn', () => {
    const r = kiemDinhKeHoach([
      { channel: 'meta', budgetShare: 0.5, rationale: 'x', citedMetrics: ['meta.roas'] },
      { channel: 'meta', budgetShare: 0.5, rationale: 'y', citedMetrics: ['meta.roas'] },
    ], coThat);
    expect(r.loi.some((l) => l.includes('nhiều lần'))).toBe(true);
  });

  it('dồn quá nhiều vào một kênh là CẢNH BÁO, không phải lỗi', () => {
    const r = kiemDinhKeHoach([
      { channel: 'meta', budgetShare: 0.9, rationale: 'x', citedMetrics: ['meta.roas'] },
      { channel: 'tiktok', budgetShare: 0.1, rationale: 'y', citedMetrics: ['tiktok.roas'] },
    ], coThat);
    expect(r.hopLe).toBe(true);
    expect(r.canhBao[0]).toContain('rủi ro tập trung');
  });

  it('dung sai cho sai số dấu phẩy động', () => {
    const r = kiemDinhKeHoach([
      { channel: 'meta', budgetShare: 0.1, rationale: 'x', citedMetrics: ['meta.roas'] },
      { channel: 'tiktok', budgetShare: 0.2, rationale: 'y', citedMetrics: ['tiktok.roas'] },
      { channel: 'shopee', budgetShare: 0.7, rationale: 'z', citedMetrics: ['meta.roas'] },
    ], coThat);
    expect(r.hopLe).toBe(true);
  });
});

describe('chiSoCoThatTu', () => {
  it('rút khoá dạng kênh.chỉ-số', () => {
    const r = chiSoCoThatTu([kq('get_channel_summary', true, duLieuKenh)]);
    expect(r).toContain('meta.roas');
    expect(r).toContain('tiktok.spendVnd');
    expect(r).not.toContain('meta.channel');
  });

  it('bỏ qua kết quả lỗi', () => {
    expect(chiSoCoThatTu([kq('get_channel_summary', false, duLieuKenh)])).toEqual([]);
  });

  it('bỏ qua giá trị null — chỉ số không tính được thì không dẫn được', () => {
    const r = chiSoCoThatTu([kq('get_channel_summary', true, [{ channel: 'meta', cpa: null, roas: 3 }])]);
    expect(r).toContain('meta.roas');
    expect(r).not.toContain('meta.cpa');
  });
});

describe('chayAgent — toàn bộ vòng đời', () => {
  const chayCongCu = async (c: ToolCall): Promise<ToolResult> =>
    ({ tool: c.tool, ok: true, data: duLieuKenh });

  it('tra đủ và kế hoạch sạch thì chấp nhận', async () => {
    const calls: ToolCall[] = [
      { tool: 'get_channel_summary', args: { from: '2026-03-01', to: '2026-03-10' } },
      { tool: 'get_ad_performance', args: { from: '2026-03-01', to: '2026-03-10' } },
    ];
    const r = await chayAgent(calls, chayCongCu, async () => plan());
    expect(r.chapNhan).toBe(true);
    expect(r.daTraCuu).toHaveLength(2);
  });

  it('chưa tra đủ thì KHÔNG gọi tới bước sinh kế hoạch', async () => {
    const sinh = vi.fn(async () => plan());
    const r = await chayAgent(
      [{ tool: 'get_brand_dna', args: {} }], chayCongCu, sinh
    );
    expect(r.chapNhan).toBe(false);
    expect(sinh).not.toHaveBeenCalled();
    expect(r.kiemDinh.loi[0]).toContain('Chưa tra cứu đủ');
  });

  it('lời gọi sai tham số bị ghi nhận là lỗi, không làm sập cả lượt', async () => {
    const calls: ToolCall[] = [
      { tool: 'get_channel_summary', args: {} },
      { tool: 'get_ad_performance', args: { from: 'a', to: 'b' } },
    ];
    const r = await chayAgent(calls, chayCongCu, async () => plan());
    expect(r.chapNhan).toBe(false);
    expect(r.daTraCuu).toEqual(['get_ad_performance']);
  });

  it('kế hoạch dẫn chỉ số bịa thì bị chặn dù đã tra đủ', async () => {
    const calls: ToolCall[] = [
      { tool: 'get_channel_summary', args: { from: 'a', to: 'b' } },
      { tool: 'get_ad_performance', args: { from: 'a', to: 'b' } },
    ];
    const r = await chayAgent(calls, chayCongCu, async () => [
      { channel: 'meta', budgetShare: 1, rationale: 'x', citedMetrics: ['meta.chi_so_khong_ton_tai'] },
    ]);
    expect(r.chapNhan).toBe(false);
  });
});

describe('phanBoNganSach', () => {
  it('tổng phân bổ khớp đúng số tiền duyệt', () => {
    const r = phanBoNganSach(plan(), 100_000_000);
    expect(r.reduce((s, x) => s + x.vnd, 0)).toBe(100_000_000);
  });

  it('làm tròn về đơn vị nghìn đồng', () => {
    const r = phanBoNganSach([
      { channel: 'meta', budgetShare: 1 / 3, rationale: 'x', citedMetrics: ['a'] },
      { channel: 'tiktok', budgetShare: 1 / 3, rationale: 'x', citedMetrics: ['a'] },
      { channel: 'shopee', budgetShare: 1 / 3, rationale: 'x', citedMetrics: ['a'] },
    ], 10_000_000);
    expect(r.reduce((s, x) => s + x.vnd, 0)).toBe(10_000_000);
  });

  it('kế hoạch rỗng không làm vỡ', () => {
    expect(phanBoNganSach([], 1_000_000)).toEqual([]);
  });
});
