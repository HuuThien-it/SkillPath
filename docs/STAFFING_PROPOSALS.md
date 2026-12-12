# Trung tâm đề xuất nhân sự

HR có thể lọc và tìm theo nhân viên, username, quản lý, dự án, vai trò và trạng thái tại `/staffing/proposals`. Manager xem đề xuất của chính mình theo phạm vi hiện hành tại `/staffing/my-proposals`. Điểm phù hợp và mức phân bổ cao nhất được tính lại từ kỹ năng chính thức và các phân công giao với khoảng ngày của vai trò.

| Trạng thái | Quy tắc |
| --- | --- |
| PENDING | Manager gửi và điều kiện còn hiệu lực. |
| UNDER_REVIEW | HR chuyển sang cân nhắc. |
| NOT_SELECTED | HR ghi lý do và quyết định. |
| ASSIGNED | Đã phát sinh phân công phù hợp. |
| CLOSED | Dự án, vai trò, suất hoặc phạm vi nguồn làm đề xuất hết hiệu lực. |

Danh sách cân nhắc ghi riêng theo vai trò và nhân viên. Thêm hoặc bỏ không tự sinh quyết định. Các thay đổi quyết định dùng version. Giao dịch khóa Project trước rồi khóa Account theo thứ tự ID. Giao dịch phân công giữ nguyên kiểm tra suất, workload, kỹ năng và lý do ngoại lệ. Phân công cập nhật đề xuất phù hợp, gồm cả luồng phân công cũ từ trang dự án. Khóa tự nhiên giữ hành vi một đề xuất mỗi bộ vai trò/nhân viên/Manager. Đề xuất kết thúc giữ lịch sử khi dữ liệu nguồn thay đổi.

Migration 25 giữ khóa gốc và bổ sung ID, trạng thái, version, liên kết phân công và bảng lịch sử. Backfill xác định ASSIGNED từ phân công còn giữ suất. Hàng hết hiệu lực về CLOSED theo lý do nguồn. Hàng còn lại giữ PENDING. Backfill để trống thông tin quyết định chưa tồn tại và không phát thông báo.

Migration 27 ghi đóng đề xuất trong giao dịch nguồn khi phạm vi tài khoản thay đổi hoặc Manager bị thay thế. Tài khoản nâng cấp cần quyền tạo trigger. Các ghi về dự án và vai trò đóng đề xuất ngay trong giao dịch Staffing. Thay đổi trạng thái nguồn không khôi phục đề xuất đã đóng.


Migration 28 ghi thêm một sự kiện `CLOSED` khi proposal chuyển từ `PENDING` hoặc `UNDER_REVIEW` sang `CLOSED`. Sự kiện dùng thời điểm chuyển trạng thái và không gán actor cho hệ thống. Các bản ghi đã đóng trước migration giữ lý do và lịch sử sẵn có.
