export function expandQuery(query: string): string[] {
  const normalizedQuery = query.trim().replace(/\s+/g, " ");

  if (!normalizedQuery) {
    return [query];
  }

  if (normalizedQuery.split(" ").length < 5) {
    return [normalizedQuery];
  }

  const clause = lastClause(normalizedQuery);

  if (!clause || clause === normalizedQuery) {
    return [normalizedQuery];
  }

  return [normalizedQuery, clause];
}

function lastClause(query: string) {
  const separatorMatches = Array.from(query.matchAll(/,|\.|\band\b/gi));
  const lastMatch = separatorMatches.at(-1);

  if (lastMatch?.index !== undefined) {
    const clause = query.slice(lastMatch.index + lastMatch[0].length).trim();

    if (clause) {
      return clause;
    }
  }

  return query.split(" ").slice(-6).join(" ");
}
