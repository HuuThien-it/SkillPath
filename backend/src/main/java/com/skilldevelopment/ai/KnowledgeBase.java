package com.skilldevelopment.ai;

import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Versioned demo knowledge only. No database, network, upload or provider integration. */
final class KnowledgeBase {
    static final String VERSION = "skillpath-kb-v1";
    static final String SOURCE_COMMIT = "1f756e66a3e8277b77954979aa0629c5085e75c0";
    private static final String RESOURCE = "/ai/knowledge/skillpath-kb-v1.tsv";
    private static final Set<String> ROLES = Set.of("ADMIN", "HR", "MANAGER", "EMPLOYEE");
    private static final Set<String> SOURCES = Set.of("docs/SRS_TRACEABILITY.md", "docs/AI_COPILOT.md");
    private static final int MAX_BYTES = 64 * 1024;
    record Article(String id, String title, Set<String> roles, String source, String section, String text) {
        Article { roles = Set.copyOf(roles); }
    }
    private final List<Article> articles;
    private KnowledgeBase(List<Article> articles) { this.articles = List.copyOf(articles); }

    static KnowledgeBase load() throws IOException {
        try (InputStream in = KnowledgeBase.class.getResourceAsStream(RESOURCE)) {
            if (in == null) throw new IOException("Missing knowledge resource");
            byte[] bytes = in.readNBytes(MAX_BYTES + 1);
            if (bytes.length > MAX_BYTES) throw new IOException("Knowledge resource too large");
            return parse(StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes)).toString());
        }
    }
    static KnowledgeBase parse(String raw) {
        if (raw == null || raw.length() > MAX_BYTES) throw new IllegalArgumentException("Invalid knowledge size");
        var rows = new ArrayList<Article>();
        var ids = new HashSet<String>();
        String[] lines = raw.split("\\R", -1);
        if (lines.length == 0 || !lines[0].equals("id\ttitle\troles\tsource\tsection\ttext"))
            throw new IllegalArgumentException("Invalid knowledge header");
        for (int i = 1; i < lines.length; i++) {
            if (i == lines.length - 1 && lines[i].isEmpty()) continue;
            String[] f = lines[i].split("\t", -1);
            if (f.length != 6 || !f[0].matches("[a-z][a-z0-9-]{1,59}") || !ids.add(f[0]))
                throw new IllegalArgumentException("Invalid or duplicate knowledge ID");
            checkText(f[1], 120); checkText(f[4], 180); checkText(f[5], 1400);
            var roles = new HashSet<String>();
            for (String role : f[2].split(",", -1)) {
                if (!ROLES.contains(role) || !roles.add(role)) throw new IllegalArgumentException("Invalid knowledge roles");
            }
            if (!SOURCES.contains(f[3])) throw new IllegalArgumentException("Unapproved source path");
            rows.add(new Article(f[0], f[1], roles, f[3], f[4], f[5]));
            if (rows.size() > 64) throw new IllegalArgumentException("Too many articles");
        }
        if (rows.isEmpty()) throw new IllegalArgumentException("Empty knowledge resource");
        return new KnowledgeBase(rows);
    }
    private static void checkText(String text, int limit) {
        if (text.isBlank() || text.length() > limit || text.codePoints().anyMatch(Character::isISOControl))
            throw new IllegalArgumentException("Invalid article text");
    }
    List<Article> forRole(String role) {
        if (role == null || !ROLES.contains(role)) return List.of();
        return articles.stream().filter(a -> a.roles().contains(role)).toList();
    }
    /** Only use a role derived from validated server authentication in future integrations. */
    java.util.Optional<Article> find(String role, String id) {
        return forRole(role).stream().filter(a -> a.id().equals(id)).findFirst();
    }
}
