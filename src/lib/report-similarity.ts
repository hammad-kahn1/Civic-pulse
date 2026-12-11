export type SimilarityDraft = {
  title: string;
  description: string;
  area: string;
  category: string;
  latitude?: number;
  longitude?: number;
};

export type SimilarityCandidate = SimilarityDraft & {
  id: string | number;
  priority: string | null;
  status: string | null;
  created_at: string | null;
};

export type SimilarityMatch = {
  report: SimilarityCandidate;
  reasons: string[];
  distanceMeters: number | null;
  score: number;
};

const ignoredWords = new Set(["about", "after", "again", "along", "around", "been", "being", "from", "have", "into", "near", "that", "their", "there", "these", "they", "this", "under", "were", "when", "with", "would"]);

function tokens(text: string) {
  return new Set((text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])
    .filter((word) => !ignoredWords.has(word)));
}

function jaccard(leftText: string, rightText: string) {
  const left = tokens(leftText);
  const right = tokens(rightText);
  if (!left.size || !right.size) return 0;
  let shared = 0;
  for (const word of left) if (right.has(word)) shared += 1;
  return shared / (left.size + right.size - shared);
}

function sameText(left: string, right: string) {
  return left.trim().toLocaleLowerCase().replace(/\s+/g, " ") === right.trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

function distanceMeters(a: SimilarityDraft, b: SimilarityCandidate): number | null {
  if (a.latitude === undefined || a.longitude === undefined || b.latitude === undefined || b.longitude === undefined) return null;
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export function findSimilarReports(draft: SimilarityDraft, candidates: SimilarityCandidate[], limit = 5): SimilarityMatch[] {
  const boundedLimit = Math.max(1, Math.min(10, Math.floor(limit)));
  const matches: SimilarityMatch[] = [];
  for (const report of candidates) {
    const titleSimilarity = jaccard(draft.title, report.title ?? "");
    const descriptionSimilarity = jaccard(draft.description, report.description ?? "");
    const exactTitle = sameText(draft.title, report.title ?? "");
    const categoryMatch = sameText(draft.category, report.category ?? "");
    const areaMatch = sameText(draft.area, report.area ?? "");
    const distance = distanceMeters(draft, report);
    const nearby = distance !== null && distance <= 500;
    const locationScore = nearby ? 1 - distance / 500 : 0;
    const score = (exactTitle ? 0.48 : titleSimilarity * 0.42) + descriptionSimilarity * 0.24 +
      Number(categoryMatch) * 0.12 + Number(areaMatch) * 0.12 + locationScore * 0.10;
    const hasTextSupport = exactTitle || titleSimilarity >= 0.14 || descriptionSimilarity >= 0.18;
    const hasContextSupport = nearby && categoryMatch && (areaMatch || titleSimilarity >= 0.12 || descriptionSimilarity >= 0.12);
    if (score < 0.29 || (!hasTextSupport && !hasContextSupport)) continue;

    const reasons: string[] = [];
    if (exactTitle) reasons.push("Title matches exactly");
    else if (titleSimilarity >= 0.14) reasons.push("Title shares issue terms");
    if (descriptionSimilarity >= 0.18) reasons.push("Description shares issue terms");
    if (categoryMatch) reasons.push("Same category");
    if (areaMatch) reasons.push("Same reported area");
    if (nearby && distance !== null) reasons.push(`Coordinates are approximately ${Math.round(distance / 25) * 25} m apart`);
    matches.push({ report, reasons, distanceMeters: distance, score });
  }
  return matches.sort((a, b) => b.score - a.score || (b.report.created_at ?? "").localeCompare(a.report.created_at ?? "")).slice(0, boundedLimit);
}
