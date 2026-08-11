# Kiến trúc

## Luồng dữ liệu

```mermaid
flowchart TB
    M[Meta Graph] --> SM[sync service Meta]
    G[Google Ads] --> SG[sync service Google]
    S[Shopee] --> SS[sync service Shopee]
    T[TikTok] --> ST[sync service TikTok]
    P[Pancake] --> SP[sync service Pancake]

    SM & SG & SS & ST & SP --> U["Hợp nhất<br/>tiền tệ · múi giờ · định danh"]
    U --> DB[(PostgreSQL)]
    SALES[(Hệ thống bán hàng<br/>đơn hàng thật)] --> R["Đối soát"]
    DB --> R
    R --> DB

    DB --> RULE["Bộ luật tối ưu"]
    DB --> AG["AI agent<br/>tool-use"]
    RULE & AG --> Q["Hàng chờ duyệt<br/>phân cấp theo số tiền"]
    Q --> H{{"Người duyệt"}}
    H -->|duyệt| EX["Đẩy lên kênh"]
    H -->|từ chối| END([kết thúc])
```

Repo showcase công khai các hộp **Hợp nhất**, **Đối soát**, **Bộ luật tối ưu**, phần quy tắc của **AI agent** và **Hàng chờ duyệt**.

## Vì sao mỗi kênh một sync service riêng

Nhìn từ xa, năm kênh làm cùng một việc: gọi API, lấy số liệu, ghi vào bảng. Nhìn gần thì chúng không có gì chung:

| | Meta | Google | Shopee | TikTok | Pancake |
|---|---|---|---|---|---|
| Xác thực | token dài hạn, tự gia hạn | OAuth refresh | chữ ký HMAC theo request | token + app secret | API key |
| Phân trang | con trỏ | token trang | offset | con trỏ | offset |
| Giới hạn tần suất | theo tài khoản quảng cáo | theo dự án | theo cửa hàng | theo ứng dụng | không công bố |
| Báo lỗi | mã lỗi lồng trong body 200 | HTTP chuẩn | mã riêng trong body | hỗn hợp | text |

Gộp chung thành một service sẽ thành một khối `if channel ==` khổng lồ, và một kênh đổi API là phải kiểm thử lại cả năm. Tách riêng thì mỗi service nhỏ, hiểu được, và hỏng một kênh không kéo theo bốn kênh còn lại.

Ranh giới chung duy nhất giữa chúng là **kiểu dữ liệu thô** (`RawMetric`). Mọi thứ sau đó đi qua đúng một đường hợp nhất.

## Hợp nhất: ba trục quy đổi

```
số liệu thô của kênh
        │
        ├─ tiền tệ  → VND theo tỷ giá NGÀY (tham số, không phải hằng số)
        ├─ múi giờ  → ngày theo múi giờ doanh nghiệp, mốc giữa trưa
        └─ định danh → <kênh>:<mã>, vì mã chỉ duy nhất trong một kênh
        │
        ▼
   UnifiedMetric
```

Ghi vào cơ sở dữ liệu theo khoá `(quảng cáo, ngày)` với ngữ nghĩa **ghi đè**, không cộng dồn. Đồng bộ lại một khoảng ngày phải cho ra kết quả giống hệt lần đầu — đây là tính chất bắt buộc, vì việc đồng bộ lại xảy ra thường xuyên và không phải lúc nào cũng có chủ đích.

## Đối soát — vì sao hệ thống này tồn tại

Mọi kênh đều báo cáo đẹp về chính mình, và tổng doanh thu năm kênh tự báo thường gấp rưỡi tới gấp đôi doanh thu thật.

Nguyên nhân không phải gian lận mà là **cửa sổ quy kết chồng lấn**: khách thấy quảng cáo Meta, tìm trên Google, rồi mua trên Shopee. Cả ba kênh đều có cơ sở để nhận công.

Hệ thống không cố phân xử ai đúng. Nó chỉ ghi lại **hệ số thổi phồng** theo từng kênh từng ngày, và dùng hệ số đó để hiệu chỉnh khi so sánh các kênh với nhau. Kênh có hệ số 1,2 và kênh có hệ số 2,5 không thể đặt cạnh nhau bằng số thô.

## Đề xuất đi qua hai nguồn

**Bộ luật** chạy theo lịch, quét toàn bộ danh mục, sinh đề xuất cho từng quảng cáo. Nhanh, tất định, giải thích được, nhưng chỉ nhìn được một quảng cáo tại một thời điểm.

**AI agent** chạy khi người vận hành yêu cầu một bản kế hoạch phân bổ ngân sách. Nó nhìn được bức tranh toàn cục và diễn đạt được bằng ngôn ngữ, nhưng phải bị ràng buộc chặt để không bịa số.

Cả hai đổ vào **cùng một hàng chờ duyệt**. Người duyệt không cần biết đề xuất đến từ đâu — họ chỉ cần lý do và số liệu.

## Ranh giới của agent

```
       ┌──────────── agent ────────────┐
       │                                │
       │  công cụ CHỈ ĐỌC:              │
       │    get_channel_summary         │
       │    get_ad_performance          │
       │    get_product_stock           │
       │    get_brand_dna               │
       │                                │
       │  KHÔNG có công cụ nào:         │
       │    ✗ đổi ngân sách             │
       │    ✗ tắt/bật quảng cáo         │
       │    ✗ đăng bài                  │
       └────────────────┬───────────────┘
                        │ chỉ sinh ra đề xuất
                        ▼
                hàng chờ duyệt
```

Ranh giới này là cố ý và được test khoá lại: có một test quét tên mọi công cụ, chặn các động từ mang nghĩa ghi. Nó tồn tại vì thêm một công cụ tiện tay là việc rất dễ làm khi đang vội, và hậu quả thì không lộ ra ngay.

## Mô hình dữ liệu

```mermaid
erDiagram
    channels ||--o{ ad_accounts : ""
    ad_accounts ||--o{ ads : ""
    ads ||--o{ ad_metrics_daily : ""
    ads ||--o{ optimization_proposals : ""
    orders ||--o{ order_attributions : ""
    ad_metrics_daily }o--|| exchange_rates : "quy đổi theo ngày"
    optimization_proposals ||--o{ proposal_reviews : "ai duyệt · khi nào"
    media_plans ||--|{ media_plan_items : ""
    media_plans ||--o{ agent_runs : "lượt agent đã tạo ra nó"
```

`agent_runs` giữ lại **toàn bộ lượt agent**: đã gọi công cụ nào, nhận về gì, sinh ra kế hoạch nào, kiểm định pass hay fail. Không phải để gỡ lỗi mô hình — mà để khi một kế hoạch dẫn tới quyết định sai, còn truy được nó dựa trên số liệu nào.

## Những gì đã không làm

**Không tự động thực thi đề xuất, kể cả loại "an toàn".** Từng cân nhắc cho hệ thống tự tắt quảng cáo không có đơn nào sau 7 ngày — nghe như không thể sai. Nhưng "không thể sai" chỉ đúng cho tới lần đầu tiên nó sai, và lúc đó không ai chịu trách nhiệm được.

**Không tự sinh và đăng nội dung quảng cáo.** Agent đề xuất ý tưởng và bản nháp, người viết chốt. Một câu sai tông thương hiệu đăng lên trang chính thức thì gỡ xuống cũng đã có người chụp màn hình.

**Không dự báo doanh thu bằng mô hình chuỗi thời gian.** Ngành thời trang đổi bộ sưu tập theo mùa; mô hình học từ mùa trước không nói được gì về mùa sau, và một dự báo sai có vẻ khoa học còn nguy hiểm hơn không dự báo.
