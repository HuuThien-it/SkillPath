package com.skilldevelopment.department;

import jakarta.persistence.*;

@Entity
@Table(name = "departments")
class Department {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;

    @Column(nullable = false, unique = true, length = 30)
    String code;

    @Column(nullable = false, length = 120)
    String name;

    @Column(nullable = false)
    boolean active = true;

    protected Department() { }

    Department(String code, String name) {
        this.code = code;
        this.name = name;
    }
}
