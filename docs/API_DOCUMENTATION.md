# API khung năng lực và lộ trình

| API | Quyền | Kết quả |
|---|---|---|
| GET /api/positions | HR, Employee | HR xem tất cả, Employee xem vị trí hoạt động |
| GET /api/positions/{id} | HR | Vị trí và yêu cầu kỹ năng |
| POST /api/positions; PUT /api/positions/{id} | HR | Tạo hoặc sửa vị trí và toàn bộ danh sách yêu cầu |
| GET /api/positions/{id}/gap | Employee | So sánh kỹ năng đã được HR xác nhận của người gọi |
| GET /api/roadmaps | Employee | Danh sách lộ trình cá nhân |
| POST /api/roadmaps | Employee | Nhận positionId, tạo hoặc trả bản đã lưu |
| GET /api/roadmaps/{id} | Employee sở hữu, Manager được phân công, HR | Chi tiết, tiến độ và lịch sử |
| GET /api/roadmaps/employees/{employeeId} | Manager được phân công, HR | Danh sách lộ trình trong phạm vi |
| PUT /api/roadmaps/{id}/steps/{stepId} | Employee sở hữu | Nhận progress và version, trả lộ trình cập nhật |

Thiếu JWT trả 401. Sai vai trò trả 403. Với lộ trình ngoài phạm vi, API chi tiết trả 404 và API danh sách của Manager trả danh sách rỗng. Cập nhật từ phiên bản cũ trả 409.


## Minh chứng, Dashboard và khóa học

| Phương thức và đường dẫn | Quyền, dữ liệu |
|---|---|
| `POST /api/evidence` | Employee. Multipart `skillId`, tùy chọn `requestId`, `title`, tùy chọn `issuer`, `issuedOn` (ISO yyyy-MM-dd), và `file`. Khi có đề xuất, nhân viên và kỹ năng phải khớp. 201 khi lưu, 404 nếu liên kết sai, 413 nếu vượt 5 MiB, 415 nếu nội dung không hợp lệ. |
| `GET /api/evidence?requestId=…` | Employee xem file của mình. Manager và HR phải chọn đề xuất. Manager chỉ xem file của nhân viên được phân công trực tiếp. Trả metadata, không trả bytes. |
| `GET /api/evidence/{id}/file` | Tải dạng attachment. Áp dụng cùng điều kiện ownership/scope. Trả 404 nếu không có quyền với bản ghi. |
| `GET /api/dashboard/competencies` | HR toàn hệ thống, Manager theo phân công. Trả danh sách nhóm thống kê `{label,count}` gồm số nhân viên, kỹ năng xác nhận, phân bố, yêu cầu chờ, tình trạng gap và tiến độ. |
| `GET/POST /api/courses`, `PUT /api/courses/{id}` | HR quản lý `title`, `skillId`, `targetLevel`, `resourceUrl` (HTTPS, tùy chọn), `active`. Tắt khóa học để ngừng gợi ý. |
| `GET /api/employee-positions`, `PUT /api/employee-positions/{employeeId}` | HR xem và gán `positionId` đang hoạt động cho Employee. |
| `GET /api/employee-positions/me` | Employee xem vị trí do HR gán, có thể chưa thiết lập. |
| `GET /api/roadmaps/{id}/courses` | Employee chỉ xem lộ trình của mình. Gợi ý khớp kỹ năng và cấp độ mục tiêu trong bước, gồm lý do và URL nếu có. |
