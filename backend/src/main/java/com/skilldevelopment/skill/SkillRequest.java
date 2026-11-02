package com.skilldevelopment.skill;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record SkillRequest(
        @NotBlank(message = "Mã kỹ năng không được để trống")
        @Pattern(regexp = "^[A-Za-z][A-Za-z0-9_]{1,29}$", message = "Mã gồm 2-30 ký tự, bắt đầu bằng chữ và chỉ chứa chữ, số, dấu gạch dưới")
        String code,

        @NotBlank(message = "Tên kỹ năng không được để trống")
        @Size(max = 150, message = "Tên kỹ năng tối đa 150 ký tự")
        String name,

        @NotNull(message = "Phải chọn loại kỹ năng")
        SkillCategory category,

        @Size(max = 500, message = "Mô tả tối đa 500 ký tự")
        String description
) {}
