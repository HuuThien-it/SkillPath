# Báo cáo kiểm thử SkillPath

Checkpoint 09-12-2026 trên repo `F:/6DeTai/SkillPath`, baseline a269984. Dùng MySQL QA riêng trên loopback, 6 bảng và 8 kỹ năng mẫu. Runtime dùng Java 25.0.4, biên dịch target Java 21, Spring Boot 4.0.9, Maven 3.10.2, Angular 21.2.25, Node 24.21.0, npm 11.19.0 và MySQL 8.0.46.

| Kiểm tra | Lệnh hoặc thao tác | Kết quả |
|---|---|---|
| Backend baseline | `mvn -B package` | PASS |
| Backend sau sửa | `mvn -B -f <qa-build>/pom.xml package` | PASS. Đóng gói lại trong thư mục tạm sau khi Windows giữ khóa JAR ở target gốc |
| Frontend production | `npm run build` | PASS, CSS app shell vượt ngân sách cảnh báo 1,24 kB ở baseline và 1,34 kB sau bản sửa điều hướng |
| Unit và integration suite trong repo | Maven Surefire, kiểm kê frontend | SKIP. Không có test Maven và Test script Angular tại baseline |
| MySQL | Sáu script SQL, `GET /api/health`, truy vấn dữ liệu QA | PASS, CONNECTED |
| UI với Computer Use | Đăng nhập cả bốn vai trò, dashboard, tạo tài khoản, phân công, nộp Java và Git, Manager duyệt Java, HR xác nhận, tải lại trang Manager, Employee mở URL Admin | PASS cho các thao tác đã nêu |
| Từ chối qua UI | Manager từ chối Angular, HR từ chối Spring Boot | PASS ở lượt chạy lại. Lần đầu từ chối Git qua UI không lưu, nguyên nhân chưa xác nhận. API từ chối Git đã pass |
| API quyền và validation | Login sai, thiếu JWT, Employee gọi API Admin/Approvals, cấp độ 6, thiếu lý do từ chối, xử lý yêu cầu đã từ chối | PASS, lần lượt 401, 401, 403, 400, 400 và 409 |
| API từ chối và dữ liệu | Manager từ chối Git, truy vấn bảng yêu cầu, hồ sơ và lịch sử | PASS. Git REJECTED, Java CONFIRMED_HR cấp 4, ba quyết định được lưu |
| Gửi đồng thời | 12 POST với cùng Employee và kỹ năng; kiểm tra lịch sử qua GET | PASS. 1 HTTP 201, 11 HTTP 409, đúng 1 yêu cầu mới. Chạy lại script lưu trong repo cũng pass |
| Điều hướng responsive | Đổi giữa Danh mục và Kỹ năng của tôi tại 360 px | PASS. Cùng chiều rộng nội dung và vùng hiển thị, các liên kết Employee hoạt động |
| Manager ngoài phạm vi phân công, responsive đầy đủ cho từng màn hình | Chưa chạy | NOT RUN |
| CI GitHub | Workflow có trong nhánh local | BLOCKED. Chờ xử lý credential trước push |

Kiểm tra gửi đồng thời có thể chạy lại với `node scripts/test-concurrent-skill-requests.mjs`. Đặt `SKILLPATH_QA_URL` là URL loopback của frontend proxy hoặc backend, `SKILLPATH_QA_USERNAME`, `SKILLPATH_QA_PASSWORD`, và `SKILLPATH_QA_SKILL_CODE` là mã kỹ năng đang hoạt động chưa có yêu cầu mở của Employee QA. Script tạo một đề xuất QA.
