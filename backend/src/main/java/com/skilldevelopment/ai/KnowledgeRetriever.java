package com.skilldevelopment.ai;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.TreeSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;

/** Offline lexical retrieval for the small, curated demo corpus. No provider or database. */
final class KnowledgeRetriever {
    static final int MAX_QUERY = 600;
    static final int MAX_RESULTS = 3;
    private static final Set<String> STOP = Set.of("la", "gi", "cach", "nhu", "the", "nao",
        "toi", "muon", "biet", "trong", "skillpath", "he", "thong", "va", "cua", "cho", "mot",
        "co", "duoc", "khong", "hay", "lam", "sao", "ve", "nhung", "cac", "de", "tu", "voi",
        "khi", "thi", "o", "nay", "do", "tren", "giup", "minh", "ban", "xin", "hoi", "giai", "thich");
    // Public routing vocabulary, not restricted document contents. Match whole phrases.
    private static final java.util.Map<String, List<String>> TOPIC_ALIASES = java.util.Map.of(
        "skill-approval", List.of("xet duyet ky nang", "de xuat ky nang", "danh gia ky nang", "chot ket qua tu danh gia", "xac nhan tu danh gia", "phe duyet ky nang"),
        "evidence", List.of("minh chung", "chung chi", "bang cap", "bo sung ho so"),
        "skill-gap", List.of("skill gap", "khoang cach ky nang", "chenh lech trinh do", "chenh lech ky nang", "thieu hut ky nang", "chuan chuc danh"),
        "roadmap", List.of("roadmap", "lo trinh", "ke hoach phat trien nghe nghiep"),
        "job-recommendations", List.of("goi y vi tri", "vi tri cong viec", "job recommendations", "ngưỡng phù hợp"),
        "manager-scope", List.of("pham vi quyen manager", "phan cong manager", "quyen quan ly", "chuyen bo phan", "chuyen phong ban"),
        "account-administration", List.of("quan tri tai khoan", "quan ly tai khoan", "thu hoi phien", "vo hieu hoa phien", "khoa tai khoan", "doi vai tro", "revoke session"),
        "competency-dashboard", List.of("bao cao nang luc", "bao cao hang cho", "competency dashboard"),
        "assessment-cycles", List.of("chu ky danh gia", "danh gia dinh ky", "assessment cycles"),
        "copilot-demo", List.of("copilot", "chat tu do", "luu hoi thoai"));

    record Chunk(String id, String title, String text, String source, String section,
                 String sourceCommit, String corpusVersion) { }
    record Hit(Chunk chunk, double score) { }
    private final KnowledgeBase knowledge;

    KnowledgeRetriever(KnowledgeBase knowledge) { this.knowledge = Objects.requireNonNull(knowledge); }

    /** Caller must use a validated server-side role, never an untrusted request field. */
    List<Hit> search(String role, String question, int limit) {
        if (limit < 1 || limit > MAX_RESULTS) throw new IllegalArgumentException("Invalid result limit");
        if (question == null) return List.of();
        if (question.length() > MAX_QUERY) throw new IllegalArgumentException("Question too long");
        if (question.codePoints().anyMatch(c -> Character.isISOControl(c) && c != '\n' && c != '\r' && c != '\t'))
            throw new IllegalArgumentException("Invalid question control character");
        Set<String> query = terms(question);
        if (query.isEmpty()) return List.of();
        // Scope first. Neither ranking nor IDF observes unauthorized articles.
        var articles = knowledge.forRole(role);
        if (articles.isEmpty()) return List.of();
        var topicMatches = new java.util.HashMap<String, Integer>();
        String phraseQuery = " " + normalize(question) + " ";
        TOPIC_ALIASES.forEach((id, aliases) -> {
            int weight = aliases.stream().map(KnowledgeRetriever::normalize)
                .filter(a -> phraseQuery.contains(" " + a + " "))
                .mapToInt(a -> a.split(" ").length).max().orElse(0);
            if (weight > 0) topicMatches.put(id, weight);
        });
        // If a recognized topic is inaccessible, abstain instead of substituting another topic.
        // The vocabulary is static; do not read unauthorized article text or metadata.
        if (!topicMatches.isEmpty() && !articles.stream().map(KnowledgeBase.Article::id).toList()
                .containsAll(topicMatches.keySet())) return List.of();
        var titles = articles.stream().map(a -> terms(a.title() + " " + a.id())).toList();
        var bodies = articles.stream().map(a -> terms(a.text())).toList();
        var results = new ArrayList<Hit>();
        for (int i = 0; i < articles.size(); i++) {
            var article = articles.get(i);
            if (!topicMatches.isEmpty() && !topicMatches.containsKey(article.id())) continue;
            int matched = 0;
            boolean distinctive = false;
            double score = 0;
            for (String token : query) {
                boolean title = titles.get(i).contains(token);
                boolean body = bodies.get(i).contains(token);
                if (!title && !body) continue;
                matched++;
                int df = 0;
                for (int j = 0; j < articles.size(); j++) {
                    if (titles.get(j).contains(token) || bodies.get(j).contains(token)) df++;
                }
                double idf = 1 + Math.log((articles.size() + 1.0) / (df + 1.0));
                score += idf * (title ? 3 : 1);
                distinctive |= title || (df * 2 <= articles.size());
            }
            // Conservative lexical evidence, not a calibrated confidence score.
            int aliasWeight = topicMatches.getOrDefault(article.id(), 0);
            if (aliasWeight == 0 && (!distinctive || matched * 2 < query.size() || (query.size() <= 2 && matched != query.size()))) continue;
            // Each short, bounded article is a single source-preserving chunk.
            var chunk = new Chunk(article.id(), article.title(), article.text(), article.source(),
                article.section(), KnowledgeBase.SOURCE_COMMIT, KnowledgeBase.VERSION);
            results.add(new Hit(chunk, score / query.size() + 5.0 * aliasWeight));
        }
        return results.stream().sorted(Comparator.comparingDouble(Hit::score).reversed()
            .thenComparing(h -> h.chunk().id())).limit(limit).toList();
    }

    private static String normalize(String value) {
        return Normalizer.normalize(value.toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
            .replaceAll("\\p{M}+", "").replace('đ', 'd')
            .replaceAll("[^\\p{L}\\p{N}]+", " ").trim();
    }
    private static Set<String> terms(String value) {
        String normalized = normalize(value);
        var out = new TreeSet<String>();
        for (String token : normalized.split("[^\\p{L}\\p{N}]+")) {
            if (token.length() >= 2 && !STOP.contains(token)) out.add(token);
        }
        return out;
    }
}
