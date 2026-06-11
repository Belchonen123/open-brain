# Corpus

Drop one markdown file per document here. The admin "Reseed corpus" button ingests every file in this directory.

## File format

```markdown
---
tags: [healthcare, operator-protocol]
audienceLevel: basic
---

# Document title goes here (this H1 becomes the title)

Body content. Paragraphs are chunked normally by the ingestion pipeline.
```

- **Title** is taken from the first H1 in the file.
- **Tags** come from the `tags` frontmatter array if present; otherwise the file gets `["corpus"]`.
- **Audience level** is `basic`, `technical`, or `general` from frontmatter; defaults to `basic`.
- **Idempotency** is by content hash. Reseed only re-ingests files that changed.

Files in this directory ship with the repo. Treat them as source of truth.
