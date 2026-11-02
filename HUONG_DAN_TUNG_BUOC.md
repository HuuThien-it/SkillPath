# SkillPath — Setup từ đầu với IntelliJ IDEA + MySQL Workbench

**Stack:** IntelliJ IDEA 2026.2.3; Java 21; Spring Boot 4.0.9; Angular 21; MySQL 8.0 (localhost:3306); Node 20.19+, 22.12+ hoặc 24.0+.

## 0 — Không động đến CSDL cũ

Trong Workbench, các schema `graduation_management`, `bth3_product` và các dự án trước được giữ nguyên. Script mới **chỉ tạo** schema `skill_development_db`.

## 1 — MySQL Workbench: tạo database

1. Mở `Local instance MySQL80` và nhập mật khẩu tài khoản MySQL của bạn.
2. Menu `File → Open SQL Script` → chọn `SkillPath_Angular_Spring_MySQL/db/01_init.sql`.
3. Bấm nút tia sét **Execute All** (hoặc `Ctrl+Shift+Enter`), KHÔNG chỉ bấm vào 1 câu lệnh bất kỳ.
4. Bên trái `SCHEMAS` → bấm Refresh → thấy `skill_development_db` → `Tables` → `skills`.
5. Chạy `USE skill_development_db; SELECT COUNT(*) AS total_skills FROM skills;` → mong đợi **8**.
6. Nếu lỗi do thiếu quyền, dùng tài khoản MySQL có quyền CREATE DATABASE.

## 2 — Tạo user chỉ đọc dữ liệu cho backend

1. Trong Workbench, mở file `db/02_create_app_user.sql`.
2. Đổi chuỗi `CHANGE_ME_TO_A_STRONG_PASSWORD` thành mật khẩu bạn tự đặt (không dùng lại mật khẩu root).
3. Execute All. Nếu user đã tồn tại và bạn muốn đặt lại mật khẩu, dùng `ALTER USER` gợi ý cuối script.
4. KHÔNG commit file SQL đã chứa mật khẩu thật: script mẫu này phải được giữ nguyên nếu đẩy GitHub.

Lưu ý: backend phase 1 chỉ đọc dữ liệu, nên chỉ cấp `SELECT` cho `skill_app`.

## 3 — Mở và cấu hình IntelliJ

1. Giải nén ZIP vào `C:\Projects\SkillPath_Angular_Spring_MySQL`.
2. Mở IntelliJ → `Open` → chọn **thư mục gốc**.
3. `File → Project Structure → Project`: chọn Project SDK JDK 21; có thể chọn Download JDK nếu chưa cài.
4. Khi IntelliJ chưa tự import Maven: mở `backend/pom.xml`, nhấp biểu tượng Maven ở góc hoặc `View → Tool Windows → Maven` → Add/Link Maven Projects → chọn `backend/pom.xml`.
5. Chờ Maven import xong. IntelliJ bản Community vẫn có thể chạy bằng Maven trong Terminal.

## 4 — Spring Boot: cấu hình kết nối MySQL

1. Vào `Run → Edit Configurations...`.
2. Thêm **Application** với Main class `com.skilldevelopment.SkillDevelopmentApplication`, module backend, JDK 21. (Nếu không có template này, chạy `spring-boot:run` ở Maven Tool Window hoặc terminal có Maven.)
3. Trong **Environment variables**, thêm hai biến:
   - `DB_USERNAME=skill_app`
   - `DB_PASSWORD=<mật khẩu bạn đặt ở bước 2>`
4. `Apply` → `Run`. Nếu cần, chọn module classpath của `backend`.
5. Kiểm tra browser:
   - `http://localhost:8080/api/health` → `{"status":"UP","database":"CONNECTED"}`
   - `http://localhost:8080/api/skills` → JSON gồm 8 kỹ năng.

### Nếu IntelliJ không hiện Application Run

Dùng terminal **PowerShell** trong IntelliJ, cd tới backend:

```powershell
cd backend
$env:DB_USERNAME="skill_app"
$env:DB_PASSWORD="MAT_KHAU_BAN_DA_DAT"
mvn spring-boot:run
```

Lưu ý: cách Terminal cần cài Maven và có `mvn` trong PATH; không cần Maven CLI nếu chạy trong IntelliJ với Maven tool window.

## 5 — Angular: chạy giao diện

Mở Terminal **mới** trong IntelliJ:

```powershell
cd frontend
node -v
npm -v
npm install
npm start
```

Truy cập `http://localhost:4200`. UI sẽ tự gọi `/api/skills` và `/api/health` qua proxy đến `localhost:8080`.

## 6 — GitHub minh chứng nộp bài

1. Mở Terminal ở **thư mục gốc** (không phải backend/frontend):

```powershell
git init
git add .
git status
git commit -m "chore: initialize SkillPath Angular Spring Boot MySQL starter"
```

2. Tạo **repository mới** trên GitHub có tên `Employee-Skill-Development-System` (nên chọn Private trong giai đoạn đang làm; bật quyền xem cho giáo viên nếu cần).
3. Không tích `Initialize with README` nếu repo local đã có README để tránh merge ngoài ý muốn.
4. Trên terminal, thay `<TEN_GITHUB_CUA_BAN>` thành username GitHub thật, chạy:

```powershell
git branch -M main
git remote add origin https://github.com/<TEN_GITHUB_CUA_BAN>/Employee-Skill-Development-System.git
git push -u origin main
```

5. Chụp ảnh 4 minh chứng: (1) bảng `skills` trong Workbench, (2) `/api/health`, (3) `/api/skills`, (4) Angular và (5) GitHub commit.

Trước `git add .` luôn kiểm tra `.gitignore`, không đưa lên GitHub `node_modules/`, `target/`, `.idea/`, `.env`, file mật khẩu hay thông tin nhân viên thật.

## 7 — Lỗi thường gặp

| Lỗi | Cách xử lý |
|---|---|
| `Access denied for user 'skill_app'` | Kiểm tra mật khẩu, CREATE/ALTER USER và DB_USERNAME trong IntelliJ. |
| `Unknown database 'skill_development_db'` | Chạy lại toàn bộ `db/01_init.sql`, refresh SCHEMAS. |
| `Communications link failure` | MySQL80 service chưa chạy, sai host hoặc port 3306. |
| `port 8080 already in use` | Tắt ứng dụng khác chiếm port 8080. |
| `npm: command not found` | Cài Node.js phù hợp và mở lại Terminal. |
| Angular không hiển thị dữ liệu | Kiểm tra backend /api/skills; đảm bảo dùng `npm start` để proxy /api. |

## 8 — Tiếp theo theo SRS

Sau khi 8 kỹ năng được hiển thị từ MySQL, ưu tiên Authentication JWT và Roles trước khi tạo API chỉnh sửa dữ liệu, để tránh tạo API quản lý nhân viên không được bảo vệ.
