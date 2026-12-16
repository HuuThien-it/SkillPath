package com.skilldevelopment.analytics;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
class TalentAnalyticsControllerTest {
    private final LocalDate today=LocalDate.of(2026,12,15);
    @Test void validSingleDay(){ assertDoesNotThrow(()->TalentAnalyticsController.validateDates(today,today,today)); }
    @Test void validMaxPeriod(){ assertDoesNotThrow(()->TalentAnalyticsController.validateDates(today.minusDays(365),today,today)); }
    @Test void rejectsLongPeriod(){ assertThrows(ResponseStatusException.class,()->TalentAnalyticsController.validateDates(today.minusDays(366),today,today)); }
    @Test void rejectsReversedPeriod(){ assertThrows(ResponseStatusException.class,()->TalentAnalyticsController.validateDates(today,today.minusDays(1),today)); }
    @Test void rejectsFuturePeriod(){ assertThrows(ResponseStatusException.class,()->TalentAnalyticsController.validateDates(today,today.plusDays(1),today)); }
}
