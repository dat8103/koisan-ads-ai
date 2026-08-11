import { describe, it, expect } from 'vitest';
import {
  chuanHoaNgay, doiSangVnd, khoaQuangCao, hopNhat, gopTheoNgay,
  doiSoatDoanhThu, tongHopTheoKenh, UnifyError, TZ_DOANH_NGHIEP,
} from '../src/unify.js';
import type { RawMetric, UnifiedMetric } from '../src/types.js';

const TY_GIA = { USD: 25_000, SGD: 18_500 };

const raw = (over: Partial<RawMetric> = {}): RawMetric => ({
  channel: 'meta', externalAdId: '12345', reportDate: '2026-03-10', reportTzOffset: 7,
  spend: 100, currency: 'USD', impressions: 10_000, clicks: 200, conversions: 12, revenue: 500,
  ...over,
});

describe('chuanHoaNgay — múi giờ kênh khác múi giờ doanh nghiệp', () => {
  it('cùng múi giờ thì giữ nguyên ngày', () => {
    expect(chuanHoaNgay('2026-03-10', 7, 7)).toBe('2026-03-10');
  });

  it('kênh báo theo múi giờ Mỹ vẫn quy về đúng ngày doanh nghiệp', () => {
    // Giữa trưa ngày 10 ở múi −7 tương ứng vẫn là ngày 11 ở múi +7.
    expect(chuanHoaNgay('2026-03-10', -7, 7)).toBe('2026-03-11');
  });

  it('lấy giữa trưa làm mốc nên lệch vài giờ không đẩy sang ngày bên cạnh', () => {
    // Lệch 5 giờ: nếu lấy nửa đêm làm mốc thì đã nhảy ngày.
    expect(chuanHoaNgay('2026-03-10', 2, 7)).toBe('2026-03-10');
  });

  it('ngày sai định dạng thì báo lỗi, không đoán', () => {
    expect(() => chuanHoaNgay('10/03/2026', 7)).toThrow(UnifyError);
  });
});

describe('doiSangVnd', () => {
  it('VND giữ nguyên', () => {
    expect(doiSangVnd(1_500_000, 'VND', TY_GIA)).toBe(1_500_000);
  });

  it('đổi theo tỷ giá được truyền vào', () => {
    expect(doiSangVnd(100, 'USD', TY_GIA)).toBe(2_500_000);
  });

  it('không có tỷ giá thì báo lỗi — không mặc định 1', () => {
    // Mặc định 1 sẽ biến 100 EUR thành 100đ và không ai nhận ra.
    expect(() => doiSangVnd(100, 'EUR', TY_GIA)).toThrow(/Chưa có tỷ giá/);
  });

  it('không phân biệt hoa thường', () => {
    expect(doiSangVnd(1, 'usd', TY_GIA)).toBe(25_000);
  });
});

describe('khoaQuangCao — mã trùng giữa các kênh', () => {
  it('gắn tiền tố kênh', () => {
    expect(khoaQuangCao('meta', '12345')).toBe('meta:12345');
  });

  it('cùng mã ở hai kênh là hai quảng cáo khác nhau', () => {
    expect(khoaQuangCao('meta', '999')).not.toBe(khoaQuangCao('tiktok', '999'));
  });
});

describe('gopTheoNgay — đồng bộ lại không được cộng dồn', () => {
  const u = (over: Partial<UnifiedMetric> = {}): UnifiedMetric => ({
    channel: 'meta', adId: 'meta:1', date: '2026-03-10',
    spendVnd: 1_000_000, impressions: 100, clicks: 10, conversions: 1, revenueVnd: 5_000_000,
    ...over,
  });

  it('chạy đồng bộ hai lần không làm chi phí tăng gấp đôi', () => {
    const r = gopTheoNgay([u(), u()]);
    expect(r).toHaveLength(1);
    expect(r[0].spendVnd).toBe(1_000_000);
  });

  it('dòng sau ghi đè dòng trước — số liệu kênh cập nhật muộn thắng', () => {
    const r = gopTheoNgay([u({ spendVnd: 1_000_000 }), u({ spendVnd: 1_200_000 })]);
    expect(r[0].spendVnd).toBe(1_200_000);
  });

  it('khác ngày hoặc khác quảng cáo thì giữ riêng', () => {
    expect(gopTheoNgay([u(), u({ date: '2026-03-11' }), u({ adId: 'meta:2' })])).toHaveLength(3);
  });

  it('kết quả xếp ổn định theo ngày rồi tới mã', () => {
    const r = gopTheoNgay([u({ adId: 'meta:2' }), u({ adId: 'meta:1' }), u({ date: '2026-03-09' })]);
    expect(r.map((x) => `${x.date}/${x.adId}`)).toEqual(['2026-03-09/meta:1', '2026-03-10/meta:1', '2026-03-10/meta:2']);
  });
});

describe('hopNhat', () => {
  it('quy đổi cả tiền lẫn ngày trong một bước', () => {
    const r = hopNhat(raw({ reportTzOffset: -7 }), TY_GIA);
    expect(r.adId).toBe('meta:12345');
    expect(r.spendVnd).toBe(2_500_000);
    expect(r.revenueVnd).toBe(12_500_000);
    expect(r.date).toBe('2026-03-11');
  });
});

describe('doiSoatDoanhThu — mọi kênh đều báo cáo đẹp về chính mình', () => {
  const unified: UnifiedMetric[] = [
    { channel: 'meta', adId: 'meta:1', date: '2026-03-10', spendVnd: 1_000_000, impressions: 0, clicks: 0, conversions: 5, revenueVnd: 6_000_000 },
    { channel: 'tiktok', adId: 'tiktok:1', date: '2026-03-10', spendVnd: 500_000, impressions: 0, clicks: 0, conversions: 4, revenueVnd: 4_000_000 },
  ];

  it('phát hiện kênh thổi phồng doanh thu', () => {
    const r = doiSoatDoanhThu(unified, [
      { orderId: 'o1', channel: 'meta', revenueVnd: 3_000_000, date: '2026-03-10' },
    ]);
    const meta = r.find((x) => x.channel === 'meta')!;
    expect(meta.revenueKenhBao).toBe(6_000_000);
    expect(meta.revenueThat).toBe(3_000_000);
    expect(meta.heSoThoiPhong).toBe(2);
  });

  it('không có đơn thật thì trả null, không chia cho 0 và không mặc định 1', () => {
    const r = doiSoatDoanhThu(unified, []);
    expect(r.every((x) => x.heSoThoiPhong === null)).toBe(true);
  });

  it('gộp nhiều đơn cùng kênh cùng ngày', () => {
    const r = doiSoatDoanhThu(unified, [
      { orderId: 'o1', channel: 'meta', revenueVnd: 1_000_000, date: '2026-03-10' },
      { orderId: 'o2', channel: 'meta', revenueVnd: 2_000_000, date: '2026-03-10' },
    ]);
    expect(r.find((x) => x.channel === 'meta')!.revenueThat).toBe(3_000_000);
  });
});

describe('tongHopTheoKenh', () => {
  const unified: UnifiedMetric[] = [
    { channel: 'meta', adId: 'meta:1', date: '2026-03-10', spendVnd: 1_000_000, impressions: 100, clicks: 10, conversions: 5, revenueVnd: 4_000_000 },
    { channel: 'meta', adId: 'meta:2', date: '2026-03-10', spendVnd: 1_000_000, impressions: 100, clicks: 10, conversions: 5, revenueVnd: 2_000_000 },
    { channel: 'shopee', adId: 'shopee:1', date: '2026-03-10', spendVnd: 500_000, impressions: 50, clicks: 5, conversions: 0, revenueVnd: 0 },
  ];

  it('cộng gộp theo kênh và tính ROAS', () => {
    const r = tongHopTheoKenh(unified);
    const meta = r.find((x) => x.channel === 'meta')!;
    expect(meta.spendVnd).toBe(2_000_000);
    expect(meta.roas).toBe(3);
    expect(meta.cpa).toBe(200_000);
  });

  it('không có chuyển đổi thì CPA là null, không phải 0 hay vô cực', () => {
    const shopee = tongHopTheoKenh(unified).find((x) => x.channel === 'shopee')!;
    expect(shopee.cpa).toBeNull();
    expect(shopee.roas).toBe(0);
  });

  it('xếp theo chi phí giảm dần', () => {
    expect(tongHopTheoKenh(unified)[0].channel).toBe('meta');
  });

  it('danh sách rỗng trả rỗng', () => {
    expect(tongHopTheoKenh([])).toEqual([]);
  });
});

describe('múi giờ doanh nghiệp', () => {
  it('mặc định là +7', () => {
    expect(TZ_DOANH_NGHIEP).toBe(7);
  });
});
