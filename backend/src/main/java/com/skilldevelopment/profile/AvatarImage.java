package com.skilldevelopment.profile;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Locale;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.stream.MemoryCacheImageInputStream;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

record AvatarImage(byte[] image, byte[] thumbnail) {
    static final int MAX_UPLOAD = 5 * 1024 * 1024;
    private static final int MAX_DIMENSION = 4096;
    private static final long MAX_PIXELS = 12_000_000L;

    static AvatarImage normalize(MultipartFile file) {
        if (file.getSize() > MAX_UPLOAD) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Ảnh tối đa 5 MiB.");
        }
        if (file.isEmpty()) throw invalid();

        try (var input = new MemoryCacheImageInputStream(file.getInputStream())) {
            // Select only the bundled JPEG/PNG readers after inspecting the stream.
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw invalid();
            var reader = readers.next();
            try {
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!format.equals("jpeg") && !format.equals("png")) throw invalid();
                reader.setInput(input, true, true);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width < 1 || height < 1 || width > MAX_DIMENSION || height > MAX_DIMENSION
                        || (long) width * height > MAX_PIXELS) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Kích thước ảnh vượt giới hạn.");
                }
                BufferedImage decoded = reader.read(0);
                try {
                    return new AvatarImage(encode(decoded, 512, 256 * 1024), encode(decoded, 96, 16 * 1024));
                } finally {
                    decoded.flush();
                }
            } finally {
                reader.dispose();
            }
        } catch (IOException | IllegalArgumentException ex) {
            throw invalid();
        }
    }

    private static byte[] encode(BufferedImage source, int limit, int maxBytes) throws IOException {
        int square = Math.min(source.getWidth(), source.getHeight());
        int size = Math.min(square, limit);
        int left = (source.getWidth() - square) / 2;
        int top = (source.getHeight() - square) / 2;
        BufferedImage normalized = new BufferedImage(size, size, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = normalized.createGraphics();
        try {
            graphics.setColor(Color.WHITE);
            graphics.fillRect(0, 0, size, size);
            graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            graphics.drawImage(source, 0, 0, size, size, left, top, left + square, top + square, null);
        } finally {
            graphics.dispose();
        }
        var writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        var bytes = new ByteArrayOutputStream();
        try (var output = new MemoryCacheImageOutputStream(bytes)) {
            writer.setOutput(output);
            var parameters = writer.getDefaultWriteParam();
            parameters.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            parameters.setCompressionQuality(0.82f);
            writer.write(null, new IIOImage(normalized, null, null), parameters);
        } finally {
            writer.dispose();
            normalized.flush();
        }
        if (bytes.size() > maxBytes) throw invalid();
        return bytes.toByteArray();
    }

    private static ResponseStatusException invalid() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cần tệp ảnh JPEG hoặc PNG hợp lệ.");
    }
}
