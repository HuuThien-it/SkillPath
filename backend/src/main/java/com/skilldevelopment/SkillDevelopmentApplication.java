package com.skilldevelopment;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@org.springframework.scheduling.annotation.EnableScheduling
@SpringBootApplication
public class SkillDevelopmentApplication {
    public static void main(String[] args) {
        SpringApplication.run(SkillDevelopmentApplication.class, args);
    }
}
