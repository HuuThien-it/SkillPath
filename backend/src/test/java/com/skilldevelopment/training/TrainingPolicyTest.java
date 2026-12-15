package com.skilldevelopment.training;

import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;
import static com.skilldevelopment.training.TrainingPolicy.*;

class TrainingPolicyTest {
    @Test void completeLearningRequiresSeparateConfirmation() {
        var started=transition(new State(Status.ASSIGNED,0),Action.PROGRESS,100,null);
        assertThat(started).isEqualTo(new State(Status.IN_PROGRESS,100));
        var submitted=transition(started,Action.SUBMIT,null,null);
        assertThat(submitted.status()).isEqualTo(Status.PENDING_COMPLETION);
        assertThat(transition(submitted,Action.CONFIRM,null,null)).isEqualTo(new State(Status.COMPLETED,100));
    }
    @Test void prematureSubmitAndConfirmRejected() {
        assertThatThrownBy(()->transition(new State(Status.IN_PROGRESS,99),Action.SUBMIT,null,null)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(()->transition(new State(Status.IN_PROGRESS,100),Action.CONFIRM,null,null)).isInstanceOf(IllegalStateException.class);
    }
    @Test void returnRequiresReasonAndAllowsCorrection() {
        var pending=new State(Status.PENDING_COMPLETION,100);
        assertThatThrownBy(()->transition(pending,Action.RETURN,null," ")).isInstanceOf(IllegalArgumentException.class);
        var returned=transition(pending,Action.RETURN,null,"Bổ sung kết quả");
        assertThat(returned.status()).isEqualTo(Status.IN_PROGRESS);
        assertThat(transition(returned,Action.PROGRESS,80,null).progress()).isEqualTo(80);
    }
    @Test void terminalEnrollmentsCannotChange() {
        for(var status: new Status[]{Status.COMPLETED,Status.CANCELLED}) {
            for(var action:Action.values()) assertThatThrownBy(()->transition(new State(status,100),action,100,"reason")).isInstanceOf(IllegalStateException.class);
        }
    }
    @Test void cancelRequiresReasonAndPreservesProgress() {
        var current=new State(Status.IN_PROGRESS,42);
        assertThatThrownBy(()->transition(current,Action.CANCEL,null,null)).isInstanceOf(IllegalArgumentException.class);
        assertThat(transition(current,Action.CANCEL,null,"Không còn nhu cầu")).isEqualTo(new State(Status.CANCELLED,42));
    }
    @Test void progressCannotChangeWhilePendingAndMustBeBounded() {
        assertThatThrownBy(()->transition(new State(Status.PENDING_COMPLETION,100),Action.PROGRESS,80,null)).isInstanceOf(IllegalStateException.class);
        for(int value:new int[]{-1,101}) assertThatThrownBy(()->transition(new State(Status.ASSIGNED,0),Action.PROGRESS,value,null)).isInstanceOf(IllegalArgumentException.class);
    }
}
