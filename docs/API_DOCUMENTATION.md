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
| `PUT /api/evidence/{id}/request?requestId=…` | Employee sở hữu cả hai bản ghi. Liên kết chứng chỉ chưa được gắn với đề xuất cùng kỹ năng ở trạng thái cho phép. Xem bảng SRS Completion. Trả 204. |
| `GET /api/evidence`, `POST /api/evidence` | Metadata thêm `review_status`. Chỉ nhận upload có `requestId` khi đề xuất cùng kỹ năng đang chờ Manager hoặc chờ Employee bổ sung. Tệp lưu riêng vẫn được hỗ trợ. |

Dữ liệu dự án gồm `name`, `projectRole`, `startedOn`, `endedOn`, `description`, `technologies`, `status`, `outcome` và `skillIds`. Ngày dùng ISO yyyy-MM-dd. `ONGOING` để trống ngày kết thúc. `COMPLETED` và `CANCELLED` cần ngày kết thúc từ ngày bắt đầu đến hiện tại. Mã 400 báo dữ liệu không hợp lệ, 404 báo bản ghi ngoài phạm vi hoặc không tồn tại, 409 báo phiên bản cũ hoặc đề xuất đã qua bước Manager.

Menu Employee bổ sung `/evidence`, `/projects` và `/job-recommendations`. `/positions?position=…` mở Skill Gap của vị trí và `/roadmap?position=…` chọn vị trí để tạo lộ trình. `/roadmap?roadmap=…` mở lộ trình đã lưu.

## SRS Completion

| Endpoint | Quyền và quy tắc |
| --- | --- |
| `POST /api/approvals/{id}/request-evidence` | Manager trong phân công hiệu lực hoặc HR ở bước của mình. Body `{"comment":"Nội dung cần bổ sung"}`. Trả 200, 400 khi thiếu lý do, 404 cho Manager ngoài phạm vi và 409 khi sai trạng thái. |
| `POST /api/my/skill-requests/{id}/resubmit` | Employee sở hữu đề xuất. Cần thêm ít nhất một minh chứng so với thời điểm bị yêu cầu. Trả 204 và đưa về cấp đã yêu cầu. Đề xuất khác chủ sở hữu trả 404. Lặp lại hoặc thiếu tệp mới trả 409. |
| `GET /api/my/skill-requests`, `GET /api/approvals/{manager,hr}` | Có `EVIDENCE_MANAGER`, `EVIDENCE_HR` và lịch sử có ID. Quyết định `EVIDENCE_REQUESTED` ghi người yêu cầu và lý do. `RESUBMITTED` ghi Employee và thời điểm. |
| `POST /api/evidence`, `PUT /api/evidence/{id}/request?requestId=…` | Gắn tệp vào đề xuất sở hữu, cùng kỹ năng, ở `PENDING_MANAGER`, `EVIDENCE_MANAGER` hoặc `EVIDENCE_HR`. Bản ghi được khóa khi kiểm tra trạng thái. Trạng thái khác trả 409. Upload tệp lưu riêng vẫn được hỗ trợ. |
| `GET /api/people-search`, `GET /api/people-search/export` | HR hoặc Manager. Bộ lọc kết hợp bằng AND gồm `name`, `department`, `position`, `skillId`, `minLevel`, `certificate`, `project`, `technology`, `projectSkillId`. Các tiêu chí dự án phải khớp cùng một dự án. Cấp độ đọc từ hồ sơ đã xác nhận. Kết quả sắp theo cấp giảm dần nếu chọn kỹ năng, rồi tên, rồi ID. GET phân trang `page` từ 0 và `size` tối đa 50. CSV sử dụng cùng tiêu chí, giới hạn 5.000 dòng, có BOM UTF-8 và xử lý ô công thức. |
| `GET /api/people-search/saved`, `POST /api/people-search/saved`, `DELETE /api/people-search/saved/{id}` | Chủ sở hữu bộ lọc. GET trả tối đa 50 bộ lọc mỗi trang. POST nhận `{label,criteria}` và lưu theo tên trong tài khoản. DELETE trả 404 nếu không thuộc người gọi. Dùng lại tiêu chí qua GET tìm kiếm, với quyền ở thời điểm gọi. |
| `GET /api/assessment-cycles`, `POST /api/assessment-cycles` | HR xem toàn bộ và tạo bằng `{name,startsOn,endsOn,departmentIds}`. Phòng ban hiệu lực, không trùng tên và khoảng ngày, có ít nhất một Employee đang hoạt động. Manager xem chu kỳ có Employee thuộc phân công hiện tại. |
| `GET /api/assessment-cycles/{id}/members` | HR hoặc Manager theo phạm vi. Hỗ trợ `incomplete=true`, `page` và `size`. Thành viên của chu kỳ được chốt khi tạo, với quyền Manager được tính lại theo phân công hiện tại. |
| `GET, POST /api/assessment-cycles/{id}/members/{employee}/reviews` | GET lịch sử theo phạm vi. POST dành cho Manager, nhận `{skillId,level,comment}`, trả 204 khi ghi. Chỉ ghi trong chu kỳ mở, tối đa một đánh giá mỗi kỹ năng/nhân viên/chu kỳ. Không ghi vào `employee_skills`. |
| `GET /api/skill-taxonomy`, `PUT /api/skill-taxonomy/{code}` | Người đăng nhập đọc. HR chỉnh `{label,description}` cho hai mã loại hiện tại và cấp 1–5. Lưu người thực hiện cùng giá trị trước/sau. |
| `GET /api/my/dashboard`, `GET /api/manager/reports`, `GET /api/hr/reports` | Có thêm `evidenceRequested` cho số đề xuất đang chờ Employee bổ sung. HR áp dụng bộ lọc báo cáo và Manager chỉ đếm nhân viên thuộc phân công hiệu lực. |

Theo BR-12, Employee có thể lấy nội dung của đề xuất bị từ chối để chỉnh và gửi một đề xuất mới. Quyết định cũ và tệp cũ tiếp tục gắn với đề xuất đã bị từ chối.

Quy tắc tạm thời để tính hoàn thành chu kỳ là có ít nhất một đánh giá kỹ năng hợp lệ do Manager ghi trong chu kỳ. Chu kỳ dùng ngày Việt Nam và chuyển sang Đã kết thúc sau ngày cuối. Bộ nhắc chọn Employee còn thiếu đánh giá trong khoảng từ 7 ngày trước hạn đến hết ngày cuối, với sự kiện duy nhất theo Employee và chu kỳ.

FR-16 tái sử dụng `JavaMailSender`. Đặt `SKILL_NOTIFICATIONS_ENABLED=true` để chạy bộ gửi và nhắc chu kỳ. Bản ghi outbox được tạo trong giao dịch nghiệp vụ và worker đọc sau commit. Luồng OTP sử dụng cấu hình SMTP hiện hành. Event key chống tạo trùng theo sự kiện và người nhận. Các sự kiện được gửi khi Employee gửi đề xuất, Manager chuyển HR, Manager/HR từ chối, HR xác nhận, cần bổ sung, gửi lại, đến cửa sổ nhắc chu kỳ hoặc phát hiện vị trí phù hợp. Người nhận là Manager có phân công, HR đang hoạt động ở bước HR, hoặc Employee sở hữu nghiệp vụ. Kết quả phù hợp dùng ngưỡng FR-13 hiện tại và chống lặp theo cặp vị trí–Employee.

Trước mỗi lần gửi `CYCLE_REMINDER`, worker kiểm tra lại chu kỳ còn mở trong khoảng ngày bắt đầu đến ngày kết thúc, tính cả hai ngày theo `Asia/Ho_Chi_Minh`. Worker kiểm tra lại người nhận và trạng thái đánh giá. Nhắc chờ xử lý khi worker ngừng nhiều ngày sẽ chuyển sang `SKIPPED` nếu chu kỳ đã đóng, chưa mở hoặc nhân viên đã hoàn thành.

Worker dùng `FOR UPDATE SKIP LOCKED`, lưu lần thử, lease, trạng thái và mã lỗi. Có tối đa bốn lần thử, với backoff 15/30/60 giây. Không lưu nội dung email hoặc thông tin xác thực vào nhật ký lỗi. Nếu tiến trình mất sau khi SMTP nhận thư, lease hết hạn chuyển sang `UNKNOWN`; retry khi máy chủ đã nhận nhưng kết nối báo lỗi vẫn có thể tạo thư trùng. Giám sát `FAILED` và `UNKNOWN` qua bảng outbox.


## Skill Matrix V3.1

| Endpoint | Quyền | Hợp đồng |
| --- | --- | --- |
| `GET /api/skill-matrix` | ADMIN, HR, MANAGER | ADMIN nhận `summary`, `skillPage`, `columns`. HR và Manager nhận thêm `employeePage` và `rows`. Summary dùng toàn bộ tập đã lọc. |
| `GET /api/skill-matrix/export.csv` | ADMIN, HR, MANAGER | Cùng bộ lọc và phạm vi. Admin nhận tổng hợp. HR và Manager nhận ma trận. CSV áp dụng cho tất cả trang. |
| `GET /api/my/skills`, `GET /api/employee-positions/me`, `GET /api/positions/{id}/gap` | EMPLOYEE | Các API hiện có cấp dữ liệu cho chế độ cá nhân. Danh tính Employee lấy từ JWT. |

Bộ lọc chung gồm `employee` tối đa 150 ký tự, `department` và `position` tối đa 120 ký tự, `category` nhận `TECHNICAL` hoặc `SOFT`, `skill` tối đa 150 ký tự, `skillIds` tối đa 100 ID dương, `threshold` từ 1 đến 5 và mặc định 3. `holdersOf` lọc nhân viên đạt ngưỡng của kỹ năng hoạt động. Kèm `belowTarget=true` để lọc nhóm dưới ngưỡng hoặc chưa có cấp chính thức. Hai bộ lọc theo nhân viên và drill-down chỉ dành cho HR và Manager.

Phân trang từ 0. `page` tối đa 1.000.000, `size` mặc định 25 và tối đa 100. `skillPage` từ 0 đến 16, mỗi trang tối đa 30 cột. `positionRows=true` trả yêu cầu vị trí trên từng hàng và giới hạn `size` tới 25. Phạm vi phân tích tối đa 500 kỹ năng. CSV chi tiết tối đa 5.000 nhân viên và 100.000 ô. Vượt giới hạn phân tích hoặc xuất trả HTTP 422. Tỷ lệ `null` nghĩa là mẫu số 0. `levels` là map thưa theo ID kỹ năng. Khóa vắng hoặc ô CSV trống nghĩa là chưa có bản ghi chính thức.

Xem công thức, trường hợp biên và luồng dữ liệu trong [Skill Matrix V3.1](SKILL_MATRIX.md).

## Project Staffing V3.2

Các đường dẫn bên dưới bắt đầu bằng `/api/staffing`.

| Endpoint | Quyền | Kết quả |
| --- | --- | --- |
| `GET /projects`, `GET /projects/{id}` | HR, MANAGER, EMPLOYEE | Danh sách và chi tiết theo quyền. Danh sách hỗ trợ `status` và `search`. |
| `POST /projects`, `PUT /projects/{id}` | HR | Mã, tên, mô tả, ngày dự kiến, phòng ban và cờ công bố. |
| `PUT /projects/{id}/status` | HR | Đổi trạng thái. Hoàn thành cần `actualEnd`. |
| `POST /projects/{id}/roles`, `PUT /projects/{id}/roles/{role}` | HR | Nhu cầu, thời gian, cờ tuyển, yêu cầu cụ thể hoặc snapshot từ `templatePositionId`. Thay yêu cầu trên vai trò đã có người cần `acknowledgeImpact`. |
| `GET /catalog` | HR | Phòng ban, vị trí và kỹ năng hoạt động, tối đa 1.000 mục mỗi nhóm. |
| `GET /roles/{role}/candidates` | HR, MANAGER | `name`, `shortlisted`, `proposed`; thứ tự theo điểm chính xác, khoảng thiếu và ID. |
| `GET /roles/{role}/my-match` | EMPLOYEE | Phù hợp của chính người đang đăng nhập. |
| `PUT/DELETE /roles/{role}/shortlist/{employee}` | HR | Thêm hoặc bỏ shortlist, 204. |
| `PUT /roles/{role}/proposals/{employee}` | MANAGER | Đề xuất trong phạm vi hiện hành, 204. |
| `POST /roles/{role}/assignments/{employee}` | HR | Phân công mới, 201. Dữ liệu gồm `startsOn`, `endsOn`, `allocation`, `reason`. |
| `PUT /assignments/{id}`, `PUT /assignments/{id}/status` | HR | Sửa phân công hoặc chuyển sang `COMPLETED` hay `CANCELLED`. Hoàn thành riêng cần `actualStart` và `actualEnd`. |
| `GET /projects/{id}/assignments`, `GET /assignments` | HR, MANAGER | Phân công trong phạm vi hiện hành, phân trang theo ID giảm dần. |
| `GET /projects/{id}/history` | HR | Lịch sử phân công trước/sau có actor, thời điểm và lý do. |
| `GET /dashboard` | ADMIN, HR | Tiến độ đáp ứng và nhu cầu. Danh sách phân bổ theo tên chỉ có cho HR. |
| `GET /me` | EMPLOYEE | Phân công của chính phiên JWT. |

API danh sách nhận `page` từ 0 đến 10.000, `size` từ 1 đến 50, mặc định 20. Kết quả có `items`, `total`, `page`, `size`. Tìm tên/mã tối đa 150 ký tự. Danh sách dự án xếp ngày bắt đầu và ID giảm dần. Yêu cầu cập nhật và chuyển trạng thái gửi `version` nhận từ API. Ngày dùng ISO `YYYY-MM-DD` và tính cả ngày cuối. Validation trả 400, quyền vai trò trả 403, tài nguyên ngoài phạm vi trả 404 và xung đột nghiệp vụ trả 409. Điểm `null` là vai trò chưa có yêu cầu. Cấp chính thức `null` là hồ sơ chưa có cấp cho kỹ năng. Lịch sử ở `GET /api/my/projects` có trường `source` và dành ID dương cho bản ghi tự khai báo.

### Bộ lọc phân công V3.2.1

`GET /assignments` nhận thêm các tham số tùy chọn `employee`, `projectId`, `departmentId`, `roleId`, `status`, `from`, `to`, `minAllocation`, `maxAllocation`, `workloadOn`, `minWorkload` và `maxWorkload`. Tìm nhân viên theo họ tên hoặc tên đăng nhập có thể dùng một ký tự, với dấu và hoa thường được bỏ qua. `from` và `to` lọc khoảng giao với ngày bắt đầu/kết thúc phân công. Các cận tổng phân bổ yêu cầu `workloadOn`. `GET /assignments/filter-options` trả danh mục dự án, phòng ban nhân viên và vai trò dự án trong phạm vi HR hoặc Manager hiện hành.

Xem [quy tắc nghiệp vụ Project Staffing](PROJECT_STAFFING.md).


## Work Center và thông báo V3.2.1

| Endpoint | Quyền | Kết quả |
| --- | --- | --- |
| `GET /api/notifications` | Cả bốn vai trò | Thông báo theo JWT, hỗ trợ `page`, `size`, `unread`, `kind`. |
| `GET /api/notifications/unread-count` | Cả bốn vai trò | `count` của phiên hiện tại. |
| `PUT /api/notifications/{id}/read`, `PUT /api/notifications/read-all` | Cả bốn vai trò | 204 sau khi cập nhật các mục thuộc quyền. ID ngoài quyền trả 404. |
| `GET /api/work-center` | Cả bốn vai trò | `page`, `size`, `area`, `state` và `counts` theo quyền. |
| `GET /api/work-center/messaging` | ADMIN | Chỉ số tổng hợp từ MySQL. |
| `GET /api/staffing/proposals`, `GET /api/staffing/my-proposals` | HR, Manager tương ứng | Lọc `search`, `status`, `proposalId`, phân trang. |
| `GET /api/staffing/proposals/{id}/history` | HR, Manager sở hữu còn thuộc scope | Quyết định đã ghi. |
| `PUT /api/staffing/proposals/{id}/decision` | HR | `version`, `status` và `reason`. |
| `POST /api/staffing/proposals/{id}/assignment` | HR | `proposalVersion`, `assignment`, trả 201 khi phân công thành công. |
| `GET /api/assessment-cycles/mine` | EMPLOYEE | Chu kỳ tham gia của phiên JWT, có thể lọc theo `cycleId`. |
| `GET /api/skill-matrix/filter-options` | ADMIN, HR, Manager | Tên phòng ban/vị trí trong phạm vi dữ liệu của actor. |

`GET /api/staffing/assignments` và `GET /api/staffing/me` nhận `assignmentId` để mở đúng phân công sau khi áp dụng scope.


## ADMIN onboarding V3.2.1

- `GET /api/users/picker?q=&page=0` trả tối đa 20 nhân viên đang hoạt động mỗi trang. Trường `more` báo còn trang tiếp theo. Thêm `targetDepartment` để lấy các tài khoản có thể thêm hoặc chuyển vào phòng ban đó.
- `GET /api/manager-assignments/{employeeId}` trả hồ sơ, phân công hiện có, hiệu lực và danh sách Manager hợp lệ. ID ngoài tập Employee hoạt động trả 404.
- `PUT /api/manager-assignments/{employeeId}` chấp nhận thêm `snapshot.departmentId` và `snapshot.assignedAt`. Cả hai có thể là null để biểu diễn trạng thái chưa xếp phòng hoặc chưa phân công. Nếu quyết định khác và snapshot cũ, trả 409. Payload chỉ có `managerId` tiếp tục được hỗ trợ.
- `GET /api/work-center?area=ONBOARDING&q=` trả việc tiếp nhận theo quyền ADMIN. Phân trang dùng `page` và `size` hiện hành.


### Audit liên module

`GET /api/my/skill-review-readiness` trả `managerAssigned` cho Employee theo session. API gửi đề xuất vẫn nhận yêu cầu khi Employee chưa có Manager. Khi ADMIN đổi phân công hợp lệ, các đề xuất `PENDING_MANAGER` được gửi đến Manager tiếp nhận qua Outbox.

Lịch sử đề xuất Staffing có thể chứa dòng `CLOSED` với `actorId: null` và mã lý do hệ thống. Migration 28 ghi thời điểm của chuyển trạng thái mới trong giao dịch nguồn.

## Advanced Matching V3.3

- `GET /api/staffing/roles/{role}/matching` cho HR và Manager. Query hỗ trợ `name`, `shortlisted`, `proposed`, `page`, `size` (1–50), `from`/ `to` ISO, `allocation` (1–100), `availability` (ANY, AVAILABLE, UNAVAILABLE) và `minRemaining` (0–100). Filter khả năng tham gia yêu cầu đủ ba đầu vào. Trả trang ứng viên với match cũ, advanced breakdown và trạng thái đề xuất.
- `POST /api/staffing/roles/{role}/matching/compare` cho HR và Manager. Body có `employeeIds` gồm 2–4 ID duy nhất và `window` tùy chọn. Kiểm tra quyền với toàn bộ ID tại lúc đọc.
- `GET /api/staffing/roles/{role}/my-advanced-match` cho Employee xem dữ liệu của mình. Nhận ngày và allocation tùy chọn. Trả `match`, `advanced`, `experience`, `courses`, `roadmaps`.
- Role input hỗ trợ `requirements[].weight` nguyên 1–100 và `requirements[].type` là PREFERRED hoặc MANDATORY. Trường tùy chọn bị bỏ qua giữ policy cho skill đã có. Tạo mới và sao chép Position Framework mặc định 1/PREFERRED.
- Assignment input trực tiếp và qua proposal nhận `policyVersion` tùy chọn. Khi cung cấp, phiên bản lệch trả 409 ngay trong giao dịch. Snapshot `matching.advanced` bổ sung cho event ASSIGNED. API cũ `candidates` và `my-match` giữ điểm và thứ tự cũ.

[Quy tắc và công thức](MATCHING_ALGORITHM.md).

## Avatar V3.3.1

| Phương thức và đường dẫn | Đầu vào | Kết quả |
| --- | --- | --- |
| `GET /api/profile/me/avatar` | JWT của chủ tài khoản | 200 với JPEG đã chuẩn hóa và `Cache-Control: no-store`, hoặc 404 khi chưa có ảnh. |
| `PUT /api/profile/me/avatar` | `multipart/form-data`, trường `file` | 204 sau khi ghi. 400 với ảnh lỗi, định dạng hoặc pixel ngoài giới hạn. 413 với file quá 5 MiB. |
| `DELETE /api/profile/me/avatar` | JWT của chủ tài khoản | 204, kể cả khi ảnh đã được xóa. |
| `POST /api/profile/avatar-thumbnails` | JSON `{"ids":[21,22]}`, 1–24 ID dương | 200 với mảng thưa gồm `id` và `image` là thumbnail JPEG Base64. Chỉ có ID có ảnh và được phép đọc. Phản hồi `no-store`. |

Mỗi thao tác yêu cầu phiên hợp lệ thuộc một trong bốn role. ID ghi/xóa lấy từ chủ thể đăng nhập. Username và phân quyền chi tiết xem [quyền Avatar](AVATAR_MANAGEMENT.md#quyền).

### Employee Directory

Danh sách `GET /api/hr/employees` và `GET /api/manager/employees` giữ `items`, `total`, các bộ lọc và thứ tự hiện hành. Bổ sung `items[].username` và `skillTags`, một map từ ID nhân viên đến tối đa ba mục `{id, name, level}` đã xác nhận, sắp theo cấp giảm dần rồi tên và ID. Map chỉ chứa kỹ năng của các dòng trong trang đã qua bộ lọc và kiểm tra quyền. Hồ sơ chi tiết dùng chung DTO Employee bổ sung username.
