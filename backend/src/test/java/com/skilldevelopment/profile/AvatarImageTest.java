package com.skilldevelopment.profile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.util.zip.CRC32;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

class AvatarImageTest {
    @Test
    void cropsAndReencodesWithoutTrustingFilenameOrMediaType() throws IOException {
        BufferedImage picture = new BufferedImage(900, 620, BufferedImage.TYPE_INT_ARGB);
        var canvas = picture.createGraphics();
        try {
            canvas.setColor(Color.RED);
            canvas.fillRect(140, 0, 620, 620);
        } finally {
            canvas.dispose();
        }
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(picture, "png", bytes);
        var normalized = AvatarImage.normalize(file("picture.bin", "application/octet-stream", bytes.toByteArray()));
        var image = ImageIO.read(new ByteArrayInputStream(normalized.image()));
        var thumb = ImageIO.read(new ByteArrayInputStream(normalized.thumbnail()));
        assertThat(image.getWidth()).isEqualTo(512);
        assertThat(image.getHeight()).isEqualTo(512);
        assertThat(new Color(image.getRGB(10, 10)).getRed()).isGreaterThan(230);
        assertThat(thumb.getWidth()).isEqualTo(96);
        assertThat(thumb.getHeight()).isEqualTo(96);
        assertThat(normalized.image().length).isLessThanOrEqualTo(256 * 1024);
        assertThat(normalized.thumbnail().length).isLessThanOrEqualTo(16 * 1024);
    }

    @Test
    void rejectsOversizePayloadBeforeReadingImage() {
        assertStatus(file("image.png", "image/png", new byte[AvatarImage.MAX_UPLOAD + 1]), HttpStatus.PAYLOAD_TOO_LARGE);
    }

    @Test
    void rejectsSpoofedAndCorruptImages() {
        assertStatus(file("image.png", "image/png", "<svg/>".getBytes()), HttpStatus.BAD_REQUEST);
        assertStatus(file("image.jpg", "image/jpeg", new byte[]{(byte) 0xff, (byte) 0xd8, (byte) 0xff}),
                HttpStatus.BAD_REQUEST);
    }

    @Test
    void rejectsExcessivePixelCountFromPngHeader() throws IOException {
        var bytes = new ByteArrayOutputStream();
        try (var png = new DataOutputStream(bytes)) {
            png.writeLong(0x89504e470d0a1a0aL);
            png.writeInt(13);
            var header = java.nio.ByteBuffer.allocate(17)
                    .putInt(0x49484452).putInt(4000).putInt(4000).put(new byte[]{8, 2, 0, 0, 0}).array();
            png.write(header);
            var crc = new CRC32();
            crc.update(header);
            png.writeInt((int) crc.getValue());
        }
        assertStatus(file("image.png", "image/png", bytes.toByteArray()), HttpStatus.BAD_REQUEST);
    }

    private static MockMultipartFile file(String name, String type, byte[] bytes) {
        return new MockMultipartFile("file", name, type, bytes);
    }

    private static void assertStatus(MockMultipartFile input, HttpStatus status) {
        assertThatThrownBy(() -> AvatarImage.normalize(input)).isInstanceOfSatisfying(
                ResponseStatusException.class, failure -> assertThat(failure.getStatusCode()).isEqualTo(status));
    }
}
