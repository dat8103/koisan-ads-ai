/**
 * Dữ liệu mẫu — BỊA HOÀN TOÀN.
 *
 * Tên chiến dịch, số liệu chi tiêu, doanh thu và tỷ giá ở đây là hư cấu. Không
 * có số liệu quảng cáo thật của bất kỳ doanh nghiệp nào.
 */

import type { AdSnapshot, RawMetric } from '../src/index.js';
import type { DonHangThat } from '../src/unify.js';

export const NOW = new Date('2026-03-10T09:00:00.000Z');

export const TY_GIA = { USD: 25_000, SGD: 18_500 };

/** Số liệu thô như từng kênh trả về — khác nhau về tiền tệ và múi giờ báo cáo. */
export const SO_LIEU_THO: RawMetric[] = [
  { channel: 'meta', externalAdId: 'A1001', reportDate: '2026-03-09', reportTzOffset: -7, spend: 120, currency: 'USD', impressions: 210_000, clicks: 4_200, conversions: 68, revenue: 640 },
  { channel: 'meta', externalAdId: 'A1002', reportDate: '2026-03-09', reportTzOffset: -7, spend: 95, currency: 'USD', impressions: 180_000, clicks: 2_100, conversions: 9, revenue: 120 },
  { channel: 'tiktok', externalAdId: 'T2001', reportDate: '2026-03-10', reportTzOffset: 8, spend: 2_400_000, currency: 'VND', impressions: 340_000, clicks: 6_800, conversions: 41, revenue: 9_800_000 },
  { channel: 'shopee', externalAdId: 'S3001', reportDate: '2026-03-10', reportTzOffset: 7, spend: 1_800_000, currency: 'VND', impressions: 96_000, clicks: 3_400, conversions: 52, revenue: 14_200_000 },
  { channel: 'google', externalAdId: 'G4001', reportDate: '2026-03-10', reportTzOffset: 0, spend: 60, currency: 'USD', impressions: 44_000, clicks: 1_900, conversions: 21, revenue: 210 },
  { channel: 'pancake', externalAdId: 'P5001', reportDate: '2026-03-10', reportTzOffset: 7, spend: 0, currency: 'VND', impressions: 0, clicks: 0, conversions: 77, revenue: 21_500_000 },
];

/** Đơn hàng thật đã đối soát trong hệ thống bán hàng. */
export const DON_THAT: DonHangThat[] = [
  { orderId: 'DH001', channel: 'meta', revenueVnd: 9_000_000, date: '2026-03-10' },
  { orderId: 'DH002', channel: 'tiktok', revenueVnd: 5_200_000, date: '2026-03-10' },
  { orderId: 'DH003', channel: 'shopee', revenueVnd: 13_800_000, date: '2026-03-10' },
  { orderId: 'DH004', channel: 'google', revenueVnd: 3_100_000, date: '2026-03-10' },
];

/** Danh mục quảng cáo đang chạy, ở nhiều tình trạng khác nhau. */
export const DANH_MUC: AdSnapshot[] = [
  { adId: 'meta:A1001', channel: 'meta', name: 'Váy hoa mùa hè — video', creativeType: 'video', daysRunning: 12, dailyBudgetVnd: 1_000_000, spendVnd: 11_000_000, revenueVnd: 62_000_000, orders: 210, verifiedOrders: 168, impressions: 2_400_000, clicks: 48_000 },
  { adId: 'meta:A1002', channel: 'meta', name: 'Áo sơ mi lụa — ảnh đơn', creativeType: 'image', daysRunning: 9, dailyBudgetVnd: 800_000, spendVnd: 7_200_000, revenueVnd: 9_400_000, orders: 31, verifiedOrders: 22, impressions: 1_600_000, clicks: 18_000 },
  { adId: 'tiktok:T2001', channel: 'tiktok', name: 'Bộ sưu tập hè — clip 15s', creativeType: 'video', daysRunning: 6, dailyBudgetVnd: 600_000, spendVnd: 3_600_000, revenueVnd: 14_800_000, orders: 62, verifiedOrders: 55, impressions: 1_900_000, clicks: 39_000 },
  { adId: 'shopee:S3001', channel: 'shopee', name: 'Đấu thầu từ khoá — váy', creativeType: 'search', daysRunning: 20, dailyBudgetVnd: 400_000, spendVnd: 8_000_000, revenueVnd: 51_000_000, orders: 190, verifiedOrders: 181, impressions: 720_000, clicks: 26_000 },
  { adId: 'google:G4001', channel: 'google', name: 'Từ khoá thương hiệu', creativeType: 'search', daysRunning: 15, dailyBudgetVnd: 300_000, spendVnd: 4_500_000, revenueVnd: 0, orders: 0, verifiedOrders: 0, impressions: 310_000, clicks: 9_800 },
  { adId: 'meta:A1003', channel: 'meta', name: 'Mẫu mới — vừa lên hôm qua', creativeType: 'carousel', daysRunning: 1, dailyBudgetVnd: 500_000, spendVnd: 380_000, revenueVnd: 0, orders: 0, impressions: 62_000, clicks: 900 },
  { adId: 'meta:A1004', channel: 'meta', name: 'Chân váy midi — retarget', creativeType: 'video', daysRunning: 14, dailyBudgetVnd: 5_000_000, spendVnd: 66_000_000, revenueVnd: 310_000_000, orders: 980, verifiedOrders: 902, impressions: 8_100_000, clicks: 160_000 },
  // Chiến dịch ngân sách lớn đang lỗ — tình huống cần cấp duyệt cao nhất.
  { adId: 'tiktok:T2002', channel: 'tiktok', name: 'Chiến dịch ra mắt BST — ngân sách lớn', creativeType: 'video', daysRunning: 8, dailyBudgetVnd: 8_000_000, spendVnd: 64_000_000, revenueVnd: 72_000_000, orders: 240, verifiedOrders: 96, impressions: 12_000_000, clicks: 180_000 },
];
