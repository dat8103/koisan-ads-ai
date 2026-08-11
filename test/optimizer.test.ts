import { describe, it, expect } from 'vitest';
import {
  danhGia, danhGiaDanhMuc, chiPhiTrenDoanhThu, soDonDanhGia,
  nganSachDeXuat, tienTietKiemUocTinh, NGUONG_MAC_DINH,
} from '../src/optimizer.js';
import type { AdSnapshot } from '../src/types.js';

const ad = (over: Partial<AdSnapshot> = {}): AdSnapshot => ({
  adId: 'meta:1', channel: 'meta', name: 'Váy hoa mùa hè', creativeType: 'video',
  daysRunning: 7, dailyBudgetVnd: 500_000, spendVnd: 3_500_000,
  revenueVnd: 20_000_000, orders: 40, impressions: 100_000, clicks: 3_000,
  ...over,
});

describe('luật 0 — chưa đủ dữ liệu thì không kết luận', () => {
  it('mới chạy 1 ngày thì giữ nguyên, dù chưa có đơn nào', () => {
    const p = danhGia(ad({ daysRunning: 1, spendVnd: 200_000, orders: 0, revenueVnd: 0 }));
    expect(p.action).toBe('keep');
    expect(p.ruleId).toBe('R0-chua-du-du-lieu');
  });

  it('chi quá ít thì cũng chưa kết luận', () => {
    const p = danhGia(ad({ daysRunning: 10, spendVnd: 100_000, orders: 0, revenueVnd: 0 }));
    expect(p.ruleId).toBe('R0-chua-du-du-lieu');
  });

  it('luật này chạy TRƯỚC mọi luật khác — tắt sớm một quảng cáo tốt là sai lầm đắt', () => {
    const p = danhGia(ad({ daysRunning: 2, spendVnd: 400_000, orders: 0, revenueVnd: 0 }));
    expect(p.action).not.toBe('pause');
  });
});

describe('luật 1 — chi nhiều mà không có đơn', () => {
  it('đề xuất tắt với mức khẩn cao nhất', () => {
    const p = danhGia(ad({ orders: 0, verifiedOrders: 0, revenueVnd: 0 }));
    expect(p.action).toBe('pause');
    expect(p.ruleId).toBe('R1-khong-co-don');
    expect(p.priority).toBe(100);
  });
});

describe('luật 2 & 3 — chi phí trên doanh thu', () => {
  it('vượt trần thì tắt', () => {
    const p = danhGia(ad({ spendVnd: 12_000_000, revenueVnd: 20_000_000 })); // 60%
    expect(p.action).toBe('pause');
    expect(p.ruleId).toBe('R2-vuot-tran-chi-phi');
    expect(p.reason).toContain('càng lỗ');
  });

  it('trên mục tiêu nhưng chưa tới trần thì giảm ngân sách, không tắt hẳn', () => {
    const p = danhGia(ad({ spendVnd: 7_000_000, revenueVnd: 20_000_000 })); // 35%
    expect(p.action).toBe('reduce');
    expect(p.newDailyBudgetVnd).toBe(350_000);
  });

  it('đúng tại mục tiêu thì vẫn coi là tốt', () => {
    const p = danhGia(ad({ spendVnd: 5_000_000, revenueVnd: 20_000_000 })); // đúng 25%
    expect(p.action).toBe('scale');
  });
});

describe('luật 4 — hiệu quả tốt thì tăng ngân sách', () => {
  it('tăng theo bước, không nhảy thẳng', () => {
    const p = danhGia(ad({ dailyBudgetVnd: 1_000_000 }));
    expect(p.action).toBe('scale');
    expect(p.newDailyBudgetVnd).toBe(1_300_000);
  });

  it('không vượt trần ngân sách', () => {
    const p = danhGia(ad({ dailyBudgetVnd: 4_500_000 }));
    expect(p.newDailyBudgetVnd).toBe(NGUONG_MAC_DINH.tranNganSachNgayVnd);
  });

  it('đã chạm trần thì báo giữ nguyên kèm lý do rõ ràng', () => {
    const p = danhGia(ad({ dailyBudgetVnd: NGUONG_MAC_DINH.tranNganSachNgayVnd }));
    expect(p.action).toBe('keep');
    expect(p.ruleId).toBe('R4b-cham-tran-ngan-sach');
    expect(p.reason).toContain('nâng trần');
  });
});

describe('mọi đề xuất đều dẫn được nguồn', () => {
  it('luôn kèm chỉ số cụ thể', () => {
    for (const a of [ad(), ad({ orders: 0, revenueVnd: 0 }), ad({ daysRunning: 1 })]) {
      const p = danhGia(a);
      expect(p.evidence.length).toBeGreaterThan(0);
      expect(p.evidence.some((e) => e.metric === 'Đã chi')).toBe(true);
    }
  });

  it('lý do viết bằng ngôn ngữ nghiệp vụ, không phải mã lỗi', () => {
    const p = danhGia(ad({ orders: 0, revenueVnd: 0 }));
    expect(p.reason.length).toBeGreaterThan(30);
    expect(p.reason).toMatch(/đơn|chi|doanh thu/);
  });
});

describe('soDonDanhGia — ưu tiên đơn đã đối soát', () => {
  it('dùng đơn đối soát khi có', () => {
    expect(soDonDanhGia(ad({ orders: 40, verifiedOrders: 12 }))).toBe(12);
  });
  it('không có thì lấy số kênh báo', () => {
    expect(soDonDanhGia(ad({ orders: 40 }))).toBe(40);
  });
  it('kênh báo 40 đơn nhưng đối soát ra 0 thì vẫn phải tắt', () => {
    const p = danhGia(ad({ orders: 40, verifiedOrders: 0, revenueVnd: 0 }));
    expect(p.action).toBe('pause');
  });
});

describe('chiPhiTrenDoanhThu', () => {
  it('chưa có doanh thu thì trả null, không chia cho 0', () => {
    expect(chiPhiTrenDoanhThu(ad({ revenueVnd: 0 }))).toBeNull();
  });
  it('tính đúng tỷ lệ', () => {
    expect(chiPhiTrenDoanhThu(ad({ spendVnd: 2_000_000, revenueVnd: 10_000_000 }))).toBe(0.2);
  });
});

describe('nganSachDeXuat', () => {
  it('tăng theo bước cấu hình', () => {
    expect(nganSachDeXuat(1_000_000)).toBe(1_300_000);
  });
  it('không vượt trần', () => {
    expect(nganSachDeXuat(10_000_000)).toBe(NGUONG_MAC_DINH.tranNganSachNgayVnd);
  });
});

describe('danhGiaDanhMuc', () => {
  it('xếp đề xuất khẩn lên đầu', () => {
    const r = danhGiaDanhMuc([
      ad({ adId: 'tot' }),
      ad({ adId: 'khong-don', orders: 0, revenueVnd: 0 }),
    ]);
    expect(r[0].adId).toBe('khong-don');
  });

  it('kết quả tất định khi cùng mức khẩn', () => {
    const a = danhGiaDanhMuc([ad({ adId: 'b' }), ad({ adId: 'a' })]);
    const b = danhGiaDanhMuc([ad({ adId: 'a' }), ad({ adId: 'b' })]);
    expect(a.map((x) => x.adId)).toEqual(b.map((x) => x.adId));
  });

  it('danh mục rỗng trả rỗng', () => {
    expect(danhGiaDanhMuc([])).toEqual([]);
  });
});

describe('tienTietKiemUocTinh', () => {
  it('cộng ngân sách của các quảng cáo đề xuất tắt và phần giảm', () => {
    const ads = [
      ad({ adId: 'tat', dailyBudgetVnd: 800_000, orders: 0, revenueVnd: 0 }),
      ad({ adId: 'giam', dailyBudgetVnd: 1_000_000, spendVnd: 7_000_000, revenueVnd: 20_000_000 }),
    ];
    const r = tienTietKiemUocTinh(ads, danhGiaDanhMuc(ads));
    expect(r).toBe(800_000 + 300_000);
  });

  it('đề xuất tăng không tính là tiết kiệm', () => {
    const ads = [ad()];
    expect(tienTietKiemUocTinh(ads, danhGiaDanhMuc(ads))).toBe(0);
  });
});
