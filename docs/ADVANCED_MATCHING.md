# SkillPath V3.3 — Advanced Talent Matching

V3.3 mở rộng Project Staffing trong các màn hình sẵn có. [Thuật toán và ví dụ tính tay](MATCHING_ALGORITHM.md).

## Luồng sử dụng

1. HR mở **Nhu cầu nhân sự** và đặt cấp tối thiểu 1–5, trọng số nguyên 1–100 và loại bắt buộc hoặc ưu tiên. Tổng trọng số được chuẩn hóa tự động. Sao chép từ Position Framework tạo snapshot riêng với trọng số 1 và loại ưu tiên. Mở lại vai trò để chỉnh snapshot theo nhu cầu dự án.
2. HR hoặc Manager mở **Ứng viên**, lọc theo họ tên hoặc username, danh sách cân nhắc, đề xuất và khả năng tham gia. Để đánh giá khả năng tham gia, nhập đủ hai ngày trong vai trò và tỷ lệ 1–100%. Xem đỉnh phân bổ hiện tại, dung lượng còn lại và lý do.
3. Chọn 2–4 người từ thẻ hoặc combobox để so sánh. Bảng đối chiếu điểm Staffing hiện hành, hai chỉ số có trọng số, cấp chính thức, khoảng thiếu, nguồn kinh nghiệm, khả năng tham gia, đề xuất và danh sách cân nhắc. Manager chỉ xem nhân viên trong scope có hiệu lực tại lần truy vấn.
4. Manager gửi đề xuất. HR phân công theo quyền hiện hành. Nếu còn kỹ năng chưa đạt, nhập lý do ngoại lệ. Backend kiểm tra lại account, dự án, vai trò, suất, trùng người, workload, cấp chính thức và phiên bản policy khi có gửi phiên bản.
5. Employee mở dự án đã công bố và xem **Mức phù hợp của tôi**. Hệ thống gợi ý khóa học đang hoạt động đúng cấp mục tiêu và bước chưa hoàn tất trong Roadmap hiện có cùng kỹ năng. Phân tích này dựa trên vai trò dự án. Màn hình Skill Gap và Roadmap vẫn dùng khung vị trí. Employee tự quyết định theo học hoặc tạo Roadmap.
6. HR mở **Lịch sử**, chọn **Căn cứ lúc phân công**. Snapshot mới chứa điểm cũ, phiên bản công thức và policy, yêu cầu, cấp chính thức, gap bắt buộc và workload ngay trước quyết định. Lý do, người thực hiện và thời điểm nằm trên event gốc. Lịch sử cũ tiếp tục hiển thị điểm đã lưu.

## Dữ liệu và triển khai

Migration [29](../db/29_advanced_matching_requirements.sql) thêm `weight` và `requirement_type` vào `staffing_requirements`. Mỗi yêu cầu cũ nhận `1` và `PREFERRED`. Tệp chạy một lần sau migration 28 trên schema đã chọn. Soát backup và thử nâng cấp trên QA trước khi áp dụng chính thức. Không tạo điểm hoặc lịch sử giả cho assignment cũ.

Policy dùng `staffing_roles.version`. Payload cũ bỏ qua trường weight/type giữ giá trị đã lưu của các skill cùng ID. Luồng phân công mới gửi `policyVersion`, backend trả 409 nếu vai trò vừa đổi. API phân công cũ vẫn chấp nhận payload thiếu trường bổ sung và kiểm tra lại điều kiện hiện hành. Không phát sinh thông báo khi truy vấn hay tính lại điểm.

Xem phần V3.3 trong [API](API_DOCUMENTATION.md), [quyền](ROLE_PERMISSION_MATRIX.md) và [kết quả QA](TEST_REPORT.md).
