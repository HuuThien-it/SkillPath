# Royal Violet Design System

Các nguyên tắc này áp dụng cho Angular SkillPath. Login, Profile và Skills là tham chiếu thương hiệu. Màn hình theo vai trò dùng chung token, điều hướng, KPI, control và trạng thái phản hồi.

## Token và CSS

| Nhóm | Token |
| --- | --- |
| Màu thương hiệu | `--sp-primary` `#6D4AFF`, `--sp-primary-hover` `#5939E7`, `--sp-primary-soft`, `--sp-link` |
| Sidebar | `--sp-sidebar` `#211B3A`, `--sp-sidebar-hover`, `--sp-sidebar-active` |
| Bề mặt | `--sp-bg` `#F8F6FD`, `--sp-card` `#FFFFFF`, `--sp-border`, `--sp-control-border` |
| Chữ | `--sp-text` `#282043`, `--sp-muted`, Be Vietnam Pro với fallback Segoe UI và Arial |
| Ngữ nghĩa | `--sp-success`, `--sp-warning`, `--sp-danger` và token nền tương ứng |
| Type, spacing | `--sp-title`, `--sp-section-title`, `--sp-text-body`, `--sp-text-small`, `--sp-space-1` đến `--sp-space-6` |
| Hình học | `--sp-control-height` 44 px, `--sp-control-radius` 10 px, `--sp-radius` 16 px, `--sp-shadow`, `--sp-primary-ring` |

`frontend/src/styles.css` nạp CSS bố cục đời đầu, palette Royal Violet và primitives theo thứ tự. Global selectors áp dụng cho nội dung trong shell, kể cả các component lazy-loaded. Component CSS phụ trách bố cục riêng. Login và Quên mật khẩu sử dụng kích thước form riêng của màn hình xác thực.

## Thành phần và mẫu sử dụng

| Mẫu | Quy ước |
| --- | --- |
| Trang | `sp-page-header` chứa một h1, mô tả khi cần, và hành động chính. Dùng `sp-card` cho các phần nội dung độc lập. |
| Bộ lọc và form | `sp-filters` giữ kích thước nút và cho trường xuống dòng. `sp-form-layout`, `sp-form-group` và `sp-check` giữ quan hệ label, control và nhóm trường. Native select giữ thao tác bàn phím của trình duyệt. |
| Nút | `sp-button` mặc định là outline. Dùng `sp-button--primary`, `--secondary`, `--ghost` và `--danger` theo mức ưu tiên. Đặt `aria-busy` cùng trạng thái disabled và nhãn đang xử lý khi phù hợp. |
| Icon-only | `sp-icon-button` với accessible name trên button. `sp-icon` tự đặt `aria-hidden` và dùng SVG 20 px, stroke 1.75, `currentColor`. |
| KPI | `dl.sp-metrics` và `div[spMetric]`. Dữ liệu từ API, có nhãn, giá trị nổi bật và chú thích khi cần giải nghĩa. Hiển thị dấu gạch dài nếu API trả thiếu số đo. |
| Bảng | Dùng th với scope, `sp-number` cho cột số, wrapper cuộn ngang có accessible name và có thể focus khi phù hợp. Pagination dùng nav có nhãn. |
| Trạng thái | `sp-empty` cho danh sách rỗng, `role="alert"` cho lỗi, `role="status"` cho phản hồi lịch sự, `sp-status` cho trạng thái có chữ. |
| Dialog | Dùng native `dialog[spModal]` với nhãn và sự kiện `dismissed`. Directive mở ở top layer, hỗ trợ Escape và click backdrop, lưu và trả focus. `ConfirmDialogService` dùng cho thao tác xác nhận đơn giản. |
| Điều hướng | Sidebar desktop và drawer từ 800 px trở xuống. Drawer quản lý focus, Escape, click backdrop và inert cho nội dung phía sau. Account menu đóng khi click ngoài hoặc bấm Escape. |

## Icon mapping

| Điều hướng hoặc tác vụ | SVG |
| --- | --- |
| Tổng quan | `layout-dashboard` |
| Danh mục kỹ năng | `library-big` |
| Quản lý tài khoản | `users` |
| Phòng ban | `building-2` |
| Phân công Manager | `network` |
| Nhật ký hoạt động | `clipboard-list` |
| Bảo mật | `shield-check` |
| Hồ sơ cá nhân | `circle-user-round` |
| Hồ sơ nhân viên | `contact` |
| Xét duyệt hoặc đánh giá kỹ năng | `clipboard-check` |
| Nhu cầu đào tạo | `graduation-cap` |
| Tìm kiếm nhân sự | `search` |
| Khung năng lực HR | `layers` |
| Quản lý nhân viên | `users-round` |
| Phát triển năng lực | `trending-up` |
| Báo cáo năng lực | `chart-no-axes-combined` |
| Kỹ năng của tôi | `list-checks` |
| Chứng chỉ và minh chứng | `award` |
| Lịch sử dự án | `briefcase-business` |
| Skill Gap | `target` |
| Lộ trình | `route` |
| Gợi ý vị trí | `lightbulb` |
| Đăng xuất | `log-out` |

SVG nội bộ nằm ở `frontend/public/icons/outline.svg`. Không cần cài thêm thư viện icon.

## Màn hình SRS Completion

People Search và Chu kỳ đánh giá dùng `sp-page-header`, `sp-card`, `sp-form-layout`, `sp-filters`, `sp-button` và wrapper cuộn ngang cho bảng. Mục Chu kỳ đánh giá dùng icon `clipboard-list`. KPI chu kỳ dùng `MetricComponent` và số tổng hợp từ API của đúng vai trò. Dialog đánh giá dùng `ModalDirective`, gồm phím Escape và trả focus. Hướng dẫn cấp độ trong Danh mục kỹ năng, Hồ sơ kỹ năng, Xét duyệt, Skill Gap và Chu kỳ dùng chung phần mô tả do HR cấu hình. Lịch sử đề xuất của Employee xếp theo thẻ ở màn hình hẹp để đọc lý do và thao tác gửi lại trực tiếp.


## Skill Matrix V3.1

| Mục điều hướng | Icon |
| --- | --- |
| Ma trận kỹ năng | `grid-3x3` |

`/skill-matrix` dùng bộ lọc, KPI, trạng thái, thẻ và button Royal Violet. Bảng giữ tiêu đề và cột nhân viên khi cuộn trong vùng có nhãn. Cấp chính thức hiển thị bằng số từ 1 đến 5 với sắc độ tăng dần. Dấu ✓ và ↓ phân biệt đạt hoặc dưới ngưỡng. Dấu — dành cho ô chưa xác nhận. Tỷ lệ thiếu mẫu số hiển thị “Chưa đủ dữ liệu”. Chế độ cá nhân nằm trong `/positions?view=matrix` và dùng chung chú giải cấp do HR quản lý.

`SkillLevelGuideComponent` dùng disclosure gọn, mặc định thu gọn, kèm biểu tượng, chỉ báo 1–5 và lưới mô tả responsive. Guide nhận nhãn và mô tả từ taxonomy. Form HR dùng cùng vỏ disclosure và form primitives. `sp-disclosure` dùng cho phần lịch sử và minh chứng trong bảng. `CoverageBarComponent` dùng thanh CSS gọn, có văn bản đi kèm để biểu diễn đạt, dưới ngưỡng và chưa xác nhận. Số phần trăm trên trang Ma trận dùng locale `vi`. KPI rủi ro phân biệt chưa chọn kỹ năng, thiếu dữ liệu, không có cảnh báo và có cảnh báo.

## Project Staffing V3.2

| Điều hướng | SVG |
| --- | --- |
| Dự án nội bộ | `briefcase-business` |
| Tổng quan staffing | `chart-no-axes-combined` |
| Phân công nhân sự | `users-round` |
| Phân công của tôi | `list-checks` |

Staffing dùng sidebar chung, KPI số qua `MetricComponent`, thanh đáp ứng qua `CoverageBarComponent`, taxonomy qua `SkillLevelGuideComponent`, dialog qua `ModalDirective` và xác nhận hủy qua `ConfirmDialogComponent`. Màn hình nhỏ dùng các thẻ một cột. Nhật ký có vùng cuộn riêng để giữ kích thước nội dung chính. Trạng thái dùng `sp-status`, danh mục dùng select có nhãn thuộc form Royal Violet. Cột cấp của chi tiết ứng viên phân biệt chưa xác nhận và dưới yêu cầu bằng chữ.

Ghi nhận backlog UI riêng của V3.1 từ đặc tả bàn giao. Bộ lọc phòng ban/vị trí sẽ chuyển sang dropdown phù hợp. KPI rủi ro sẽ tách typography trạng thái khỏi typography số.


## Work Center, thông báo và phân bổ nhân sự V3.2.1

Sidebar nhóm liên kết theo quyền và mở nhóm theo URL hiện hành. Duy trì thứ tự tab tự nhiên với nút thu gọn và liên kết có `aria-current` khi được chọn. Chuông ở header dùng nút disclosure của trình duyệt, có nhãn đọc được, đóng khi nhấn Escape trong vùng chuông và khi nhấp bên ngoài. Hàng thông báo hiển thị trạng thái chưa đọc bằng chữ.

Các trang phân bổ nhân sự dùng form, nút, thẻ, phân trang và hộp thoại Royal Violet. KPI rủi ro dùng chữ cỡ thông thường cho trạng thái và cỡ số lớn cho số liệu. Phòng ban và vị trí của Skill Matrix gợi ý tên theo quyền và chấp nhận truy vấn một phần tên.


## Combobox tài khoản

`sp-searchable-combobox` nhận hàm tải trang kết quả và phát đối tượng đã chọn theo ID. Danh sách hiển thị tên, username, phòng ban và chữ viết tắt. Phím mũi tên di chuyển trong kết quả, Enter chọn mục đang được trỏ đến, Escape đóng và trả focus về input. Đi đến cuối danh sách bằng phím mũi tên hoặc dùng nút tải thêm để xem trang sau. Tên trùng được phân biệt bằng username và yêu cầu người dùng chọn một mục.

## Advanced Matching V3.3

Giữ token Royal Violet, thẻ Staffing, thanh workload và modal chung. Bộ lọc ngày, tỷ lệ và dung lượng gom trong cùng form. Combobox dùng lại keyboard và focus hiện hành để thêm người so sánh. Thẻ so sánh đọc từ dòng kỹ năng tới dấu hiệu thời gian và nguồn kinh nghiệm. Khi màn hình hẹp, các thẻ xếp dọc. Giữ nguyên mục điều hướng.

## Enterprise UI V3.3.1

- Shell dùng sidebar trắng và nền lavender Royal Violet. Chọn màu chữ nổi rõ trên nền active, giữ icon SVG SkillPath. Rail desktop giữ tên truy cập của từng liên kết. Drawer mobile giữ focus, phím Escape và có nền chặn thao tác phía sau.
- `sp-avatar` mặc định 36 px, bản hồ sơ 72 px và mục xem trước 88 px. Initials có nền lavender và chữ tím đậm. Avatar cạnh tên có thể ẩn khỏi trình đọc màn hình, avatar đứng riêng có accessible label.
- `sp-person` dùng cho định danh có avatar trong bảng và thẻ. `sp-directory` dùng toolbar có tổng kết quả, cuộn riêng vùng bảng, kỹ năng có tag văn bản và trạng thái tài khoản.
- Dashboard Employee dùng banner gradient tím và icon SkillPath. Hình bìa gợi ý khóa học dùng nền lavender và nhãn kỹ năng. Dashboard bốn vai trò chia sẻ thẻ công việc, shortcut đúng quyền và số liệu thuộc từng báo cáo.
- Cài đặt tổ chức theo mục hồ sơ, avatar, bảo mật và thông báo. Mục avatar dùng shared card và cung cấp thông tin loại tệp, lỗi, đang tải và kết quả. Các màn hình còn lại dùng nút, bảng và dialog Royal Violet đã có.
- CSS nền được tập trung trong `frontend/src/styles/enterprise.css`. Font ưu tiên Be Vietnam Pro nếu cài trên máy, rồi Segoe UI/Arial theo stack hiện hành. Build production giữ tối ưu JavaScript và CSS khi chạy offline.

## Final polish và motion

| Token | Giá trị | Mục đích |
| --- | ---: | --- |
| `--sp-motion-fast` | 140 ms | Hover, phản hồi nút, chỉ báo điều hướng và đóng dialog native còn mounted |
| `--sp-motion-normal` | 220 ms | Mở popover, mở dialog và xuất hiện thẻ |
| `--sp-motion-slow` | 380 ms | Skeleton hữu hạn và hiển thị mức tiến độ |
| `--sp-motion-rail` | 240 ms | Chuyển độ rộng cột sidebar và drawer |

Token nằm trong `frontend/src/styles/motion.css`. Các animation vào trang dùng opacity và dịch chuyển nhẹ. Thẻ shortcut chỉ nâng 2 px trên thiết bị có hover. Illustration Roadmap nổi nhẹ trong hai chu kỳ, skeleton chỉ pulse hai lần. Với `prefers-reduced-motion`, các transition về 0 ms và các animation trang trí bị tắt. Dialog vẫn dùng vòng đời native và trả focus ngay. Trình duyệt hỗ trợ discrete transitions có thể animate lúc dialog còn mounted.

Nút panel ở vùng logo trên desktop, preference lưu riêng theo username trong local storage. Rail thu gọn chừa toàn bộ phần còn lại cho nội dung và có tooltip khi rê chuột hoặc Tab vào mục. Mobile dùng hamburger ở header và giữ hành vi Escape, backdrop, inert và trả focus.

Dashboard dùng KPI gọn và card Bento xếp theo độ rộng nội dung. Card công việc giữ chiều cao theo nội dung khi rỗng. HR có đồ thị số kỹ năng đã xác nhận cho tối đa năm nhóm phòng ban có dữ liệu cao nhất trong tập đang lọc. Employee dùng vector local `illustrations/roadmap-steps.svg` và thanh tiến độ từ Roadmap hiện hành, với trạng thái riêng khi chưa có mục tiêu. Bảng, form và shortcut giữ nhãn, focus ring và vai trò tương tác hiện có.
