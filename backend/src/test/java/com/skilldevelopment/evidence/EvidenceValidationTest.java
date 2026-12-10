package com.skilldevelopment.evidence;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

class EvidenceValidationTest {
    @Test
    void acceptsReadablePngAndRejectsDisguisedContentAndUnsafeNames() throws Exception {
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), "png", bytes);
        assertEquals("image/png", EvidenceController.detect(bytes.toByteArray(), "certificate.png"));
        assertThrows(ResponseStatusException.class, () -> EvidenceController.detect(bytes.toByteArray(), "../cert.png"));
        assertThrows(ResponseStatusException.class, () -> EvidenceController.detect(bytes.toByteArray(), "fake.jpg"));
        assertThrows(ResponseStatusException.class, () -> EvidenceController.detect(new byte[]{1, 2}, "fake.png"));
    }

    @Test
    void acceptsReadablePdfAndRejectsInvalidPdf() throws Exception {
        var bytes = new ByteArrayOutputStream();
        try (var pdf = new PDDocument()) {
            pdf.addPage(new PDPage());
            pdf.save(bytes);
        }
        assertEquals("application/pdf", EvidenceController.detect(bytes.toByteArray(), "certificate.pdf"));
        assertThrows(ResponseStatusException.class, () -> EvidenceController.detect(new byte[]{1, 2}, "fake.pdf"));
    }
}
