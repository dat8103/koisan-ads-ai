/** Kiểu dữ liệu dùng chung cho nền tảng quảng cáo đa kênh. */

export type Channel = 'meta' | 'google' | 'shopee' | 'tiktok' | 'pancake';

/**
 * Một dòng số liệu thô lấy về từ một kênh.
 *
 * Mỗi kênh trả về cấu trúc và tên trường khác nhau; đây là dạng đã bóc ra khỏi
 * API nhưng **chưa hợp nhất** — tiền tệ, múi giờ và định nghĩa chuyển đổi vẫn
 * theo quy ước riêng của từng kênh.
 */
export interface RawMetric {
  channel: Channel;
  /** Mã quảng cáo theo cách đánh của kênh đó. */
  externalAdId: string;
  /** Ngày theo múi giờ mà kênh báo cáo. */
  reportDate: string;
  /** Múi giờ kênh dùng để chốt ngày, dạng offset giờ (Meta thường theo tài khoản). */
  reportTzOffset: number;
  spend: number;
  currency: string;
  impressions: number;
  clicks: number;
  /** Chuyển đổi theo cách kênh đếm — mỗi kênh một định nghĩa. */
  conversions: number;
  revenue: number;
}

/** Số liệu đã hợp nhất về một quy ước duy nhất. */
export interface UnifiedMetric {
  channel: Channel;
  adId: string;
  /** Ngày theo múi giờ của doanh nghiệp, không phải của kênh. */
  date: string;
  spendVnd: number;
  impressions: number;
  clicks: number;
  conversions: number;
  revenueVnd: number;
}

/** Trạng thái một quảng cáo tại thời điểm đánh giá. */
export interface AdSnapshot {
  adId: string;
  channel: Channel;
  name: string;
  creativeType: string;
  /** Số ngày quảng cáo đã chạy. */
  daysRunning: number;
  dailyBudgetVnd: number;
  spendVnd: number;
  revenueVnd: number;
  orders: number;
  impressions: number;
  clicks: number;
  /** Đơn thật đã đối soát với hệ thống bán hàng, khác với `conversions` kênh báo. */
  verifiedOrders?: number;
}

export type ProposalAction = 'scale' | 'reduce' | 'pause' | 'keep';

/**
 * Một đề xuất do hệ thống sinh ra.
 *
 * **Luôn ở trạng thái chờ duyệt.** Hệ thống không tự tiêu tiền — xem
 * `docs/decisions.md` QĐ-01.
 */
export interface Proposal {
  adId: string;
  action: ProposalAction;
  /** Ngân sách ngày đề xuất, chỉ có nghĩa với `scale` và `reduce`. */
  newDailyBudgetVnd?: number;
  /** Câu giải thích cho người duyệt, viết bằng ngôn ngữ nghiệp vụ. */
  reason: string;
  /** Chỉ số cụ thể đã dẫn tới kết luận — đề xuất không có dẫn chứng thì không duyệt. */
  evidence: Array<{ metric: string; value: string }>;
  /** Luật nào đã kích hoạt. */
  ruleId: string;
  /** Mức độ khẩn: càng cao càng nên xử lý trước. */
  priority: number;
}

export type ProposalStatus = 'pending' | 'approved' | 'rejected' | 'executed' | 'expired';

export interface ProposalRecord extends Proposal {
  id: string;
  status: ProposalStatus;
  createdAt: string;
  /** Người duyệt — bắt buộc có khi status là approved/rejected. */
  reviewedBy?: string;
  reviewedAt?: string;
  note?: string;
}

// ─── AI agent theo tool-use ───────────────────────────────────────────────

export type ToolName =
  | 'get_ad_performance'
  | 'get_channel_summary'
  | 'get_product_stock'
  | 'get_brand_dna';

export interface ToolCall {
  tool: ToolName;
  args: Record<string, unknown>;
}

export interface ToolResult {
  tool: ToolName;
  ok: boolean;
  data?: unknown;
  error?: string;
}

/** Bản kế hoạch truyền thông do agent đề xuất. */
export interface MediaPlanItem {
  channel: Channel;
  /** Tỷ trọng ngân sách, các mục cộng lại bằng 1. */
  budgetShare: number;
  rationale: string;
  /** Số liệu đã tra cứu để đi tới kết luận này. */
  citedMetrics: string[];
}
