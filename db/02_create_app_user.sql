-- Optional, recommended: chay file nay bang tai khoan root tren MySQL Workbench.
-- THAY 'CHANGE_ME_TO_A_STRONG_PASSWORD' thanh mat khau KHAC de dung local.
-- Khong commit file da chua mat khau that.
-- Script cap quyen READ ONLY cho giai doan 1: chua co dang nhap hay CRUD.
CREATE USER IF NOT EXISTS 'skill_app'@'localhost' IDENTIFIED BY 'CHANGE_ME_TO_A_STRONG_PASSWORD';
GRANT SELECT ON skill_development_db.* TO 'skill_app'@'localhost';
SHOW GRANTS FOR 'skill_app'@'localhost';
-- Neu tai khoan skill_app da ton tai, CREATE USER IF NOT EXISTS KHONG doi mat khau.
-- Co the doi mat khau bang cau lenh sau (sua password truoc khi thuc hien):
-- ALTER USER 'skill_app'@'localhost' IDENTIFIED BY 'CHANGE_ME_TO_A_STRONG_PASSWORD';
