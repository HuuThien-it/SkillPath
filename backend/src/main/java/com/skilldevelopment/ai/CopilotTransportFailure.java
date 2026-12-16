package com.skilldevelopment.ai;

import java.net.SocketTimeoutException;
import java.net.http.HttpTimeoutException;

/** Classify transport timeouts without reading exception messages or provider content. */
final class CopilotTransportFailure {
    static boolean isTimeout(Throwable error) {
        for (int depth = 0; error != null && depth < 16; depth++, error = error.getCause()) {
            if (error instanceof HttpTimeoutException || error instanceof SocketTimeoutException) return true;
        }
        return false;
    }
    private CopilotTransportFailure() { }
}
