package com.skilldevelopment.auth;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "user_accounts")
public class UserAccount {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 50)
    private String username;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 20)
    private UserRole role;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "session_version", nullable = false)
    private long sessionVersion;

    @Column(name = "department_id")
    private Long departmentId;

    protected UserAccount() { }

    public UserAccount(String username, String passwordHash, String fullName, UserRole role) {
        this.username = username;
        this.passwordHash = passwordHash;
        this.fullName = fullName;
        this.role = role;
        this.active = true;
    }

    public Long getId() { return id; }
    public String getUsername() { return username; }
    public String getPasswordHash() { return passwordHash; }
    public String getFullName() { return fullName; }
    public UserRole getRole() { return role; }
    public boolean isActive() { return active; }
    public long getSessionVersion() { return sessionVersion; }

    public Long getDepartmentId() { return departmentId; }

    public void moveToDepartment(long departmentId) {
        this.departmentId = departmentId;
    }

    void rename(String fullName) {
        this.fullName = fullName;
    }

    long revokeSessions() {
        return ++sessionVersion;
    }

    boolean changeRole(UserRole desired) {
        if (role == desired) return false;
        role = desired;
        revokeSessions();
        return true;
    }

    boolean changeActive(boolean desired) {
        if (active == desired) {
            return false;
        }
        active = desired;
        revokeSessions();
        return true;
    }
}
