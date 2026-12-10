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

## MANAGER V2

Các API dưới đây yêu cầu JWT của Manager đang hoạt động. Dữ liệu Employee được giới hạn bởi phân công có hiệu lực và kiểm tra lại trong mỗi yêu cầu.

| API | Tham số và kết quả |
|---|---|
| `GET /api/manager/employees` | `q`, `positionId` (vị trí hiện tại), `skillId`, `minLevel` (1–5), `certificate`, `page` (từ 0), `size` (1–50). Trả `items` và `total`. |
| `GET /api/manager/employees/{id}` | Hồ sơ, vị trí, phòng ban, kỹ năng chính thức, chứng chỉ và minh chứng, Skill Gap hiện tại và mục tiêu Roadmap. Ngoài phạm vi trả 404. |
| `GET /api/approvals/manager` | `status`, `skillId`, `employee`, `page`, `size`. Trả `items` gồm đề xuất và lịch sử hai cấp, cùng `total`. Bỏ trống trạng thái để xem tất cả. |
| `POST /api/approvals/{id}/manager-review` | API hiện có. `approve`, `evaluatedLevel` (1–5 khi duyệt), `comment` (lý do bắt buộc khi từ chối). Quyết định đã xử lý trả 409. HR xác nhận qua API hiện có. |
| `GET /api/manager/reports` | `q`, `positionId` (vị trí hiện tại hoặc mục tiêu). Tổng hợp, nhóm theo phòng ban và vị trí hiện tại, chi tiết theo nhân viên. Nếu lọc vị trí, Skill Gap, nhu cầu đào tạo và tiến độ chỉ tính cho vị trí được chọn. |
| `GET /api/manager/training-needs` | Cùng bộ lọc báo cáo. Trả các vị trí đang hoạt động, kỹ năng và cấp yêu cầu, số nhân viên còn thiếu, khóa học đang hoạt động khớp kỹ năng và cấp. |
| `GET /api/manager/reports.csv` | Cùng phạm vi và bộ lọc báo cáo. CSV UTF-8 có hàng năng lực và hàng nhu cầu đào tạo, xử lý ô văn bản có tiền tố công thức. |
| `GET /api/evidence/{id}/file`, `GET /api/roadmaps/{id}`, `GET /api/roadmaps/{id}/courses` | Tái sử dụng API minh chứng, Roadmap và gợi ý khóa học theo snapshot, có kiểm tra phân công. |
| `GET /api/positions` | Manager đọc danh mục vị trí đang hoạt động để chọn bộ lọc. |

Angular dùng `/dashboard`, `/manager/employees`, `/manager/employees/:id`, `/approvals`, `/manager/development` và `/manager/reports` cho Manager.

## EMPLOYEE V2

| API | Quyền và kết quả |
|---|---|
| `GET /api/my/employment` | Employee. Thông tin phòng ban, trạng thái phân công Manager và vị trí hiện tại của người gọi. |
| `GET /api/my/dashboard` | Employee. Kỹ năng chính thức kèm loại và cấp, số đề xuất ở mỗi hàng chờ, đề xuất bị từ chối, tổng tệp minh chứng, vị trí hiện tại, Skill Gap hiện hành và tiến độ từng lộ trình đã lưu. |
| `GET /api/my/skills` | Employee. Giữ các trường hiện có, thêm `category`. |
| `GET /api/my/skill-requests` | Employee. Thêm quyết định và thời điểm xét duyệt từng cấp, cùng `confirmedLevel` của đề xuất được HR xác nhận. |
| `GET /api/my/projects` | Employee. Danh sách dự án của chính mình, gồm `version` và tên các kỹ năng liên kết. |
| `POST /api/my/projects` | Employee. 201 sau khi ghi dự án và liên kết kỹ năng trong cùng giao dịch. |
| `PUT /api/my/projects/{id}` | Employee sở hữu. Nhận dữ liệu dự án và `version`, trả 204. |
| `DELETE /api/my/projects/{id}?version=…` | Employee sở hữu. Xóa dự án và các liên kết kỹ năng, trả 204. |
| `GET /api/hr/employees?project=…` | HR. Kết hợp bộ lọc sẵn có với từ khóa dự án theo tên, vai trò, công nghệ hoặc tên kỹ năng danh mục. |
| `GET /api/hr/employees/{id}`, `GET /api/manager/employees/{id}` | Thêm trường `projects`. Manager tiếp tục dùng phạm vi phân công hiện hành. |
| `GET /api/positions/recommendations` | Employee. Trả các vị trí hoạt động có khung năng lực và tỷ lệ đạt tối thiểu 70%, sắp xếp từ tỷ lệ cao xuống thấp, rồi theo tên và ID. Mỗi phần tử cùng cấu trúc với Skill Gap. |
| `GET /api/positions/{id}/gap/courses` | Employee. Khóa học đang hoạt động khớp kỹ năng còn thiếu và cấp mục tiêu. `stepId` trong phản hồi này là ID kỹ năng và được dùng cùng `courseId` làm khóa hiển thị. |
| `PUT /api/evidence/{id}/request?requestId=…` | Employee sở hữu cả hai bản ghi. Liên kết chứng chỉ chưa được gắn với đề xuất cùng kỹ năng đang chờ Manager. Trả 204. |
| `GET /api/evidence`, `POST /api/evidence` | Metadata thêm `review_status`. Chỉ nhận upload có `requestId` khi đề xuất cùng kỹ năng đang chờ Manager. Tệp lưu riêng vẫn được hỗ trợ. |

Dữ liệu dự án gồm `name`, `projectRole`, `startedOn`, `endedOn`, `description`, `technologies`, `status`, `outcome` và `skillIds`. Ngày dùng ISO yyyy-MM-dd. `ONGOING` để trống ngày kết thúc. `COMPLETED` và `CANCELLED` cần ngày kết thúc từ ngày bắt đầu đến hiện tại. Mã 400 báo dữ liệu không hợp lệ, 404 báo bản ghi ngoài phạm vi hoặc không tồn tại, 409 báo phiên bản cũ hoặc đề xuất đã qua bước Manager.

Menu Employee bổ sung `/evidence`, `/projects` và `/job-recommendations`. `/positions?position=…` mở Skill Gap của vị trí và `/roadmap?position=…` chọn vị trí để tạo lộ trình. `/roadmap?roadmap=…` mở lộ trình đã lưu.
