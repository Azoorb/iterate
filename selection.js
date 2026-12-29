// Nombre d'idées visé à chaque tour.
const N = 10;

// ideas : [{ text, votes, date }], une entrée par commentaire de premier niveau.
// Tri par votes, puis par ancienneté en cas d'égalité.
// fits(idea) indique si l'idée tient en moins de 100 lignes (et respecte les règles).
function select(ideas, fits) {
  const ranked = [...ideas].sort((a, b) => b.votes - a.votes || a.date - b.date);
  const kept = [];
  for (const idea of ranked) {
    if (kept.length === N) break;
    if (fits(idea)) kept.push(idea);
  }
  return kept;
}

if (typeof module !== 'undefined') module.exports = { N, select };
