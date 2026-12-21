package com.skilldevelopment.training;

import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;

@RestControllerAdvice(assignableTypes = TrainingController.class)
class TrainingErrors {

    @ExceptionHandler(HandlerMethodValidationException.class)
    ResponseEntity<Map<String, String>> invalidParameters(
            HandlerMethodValidationException ex) {

        if (ex.isForReturnValue()) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("message", "Internal server error"));
        }

        return ResponseEntity.badRequest()
                .body(Map.of("message", "Invalid request parameters"));
    }
}
