package com.skilldevelopment.training;

import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;
import static com.skilldevelopment.training.TrainingTaskPolicy.*;

class TrainingTaskPolicyTest {
    @Test void percentageUsesAcceptedTasksOnly() {
        assertThat(progress(0,3)).isZero();
        assertThat(progress(1,3)).isEqualTo(33);
        assertThat(progress(2,3)).isEqualTo(66);
        assertThat(progress(3,3)).isEqualTo(100);
        assertThatThrownBy(()->progress(0,0)).isInstanceOf(IllegalArgumentException.class);
    }
    @Test void resultRequiredAndSubmittedTaskFrozen() {
        assertThatThrownBy(()->submit(Status.PENDING,"too short")).isInstanceOf(IllegalArgumentException.class);
        assertThat(submit(Status.PENDING,"Đã hoàn thành bài thực hành và kiểm tra kết quả.")).isEqualTo(Status.SUBMITTED);
        assertThatThrownBy(()->submit(Status.SUBMITTED,"A sufficiently long report")).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(()->submit(Status.ACCEPTED,"A sufficiently long report")).isInstanceOf(IllegalStateException.class);
    }
    @Test void reviewAndCorrection() {
        assertThatThrownBy(()->review(Status.PENDING,true,null)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(()->review(Status.SUBMITTED,false," ")).isInstanceOf(IllegalArgumentException.class);
        assertThat(review(Status.SUBMITTED,false,"Bổ sung kết quả")).isEqualTo(Status.RETURNED);
        assertThat(submit(Status.RETURNED,"Đã bổ sung sản phẩm thực hành theo yêu cầu.")).isEqualTo(Status.SUBMITTED);
        assertThat(review(Status.SUBMITTED,true,null)).isEqualTo(Status.ACCEPTED);
    }
    @Test void linksOnlyHttpsWithoutCredentials() {
        assertThat(evidence(" ")).isNull();
        assertThat(evidence("https://example.com/report")).isEqualTo("https://example.com/report");
        for(String url:new String[]{"http://example.com","javascript:alert(1)","https://user:secret@example.com","https:///"}) {
            assertThatThrownBy(()->evidence(url)).isInstanceOf(IllegalArgumentException.class);
        }
    }
}
