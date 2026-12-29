// Number of ideas to build each round.
const N = 10;

// ideas: [{ text, votes, date }], one entry per top-level comment.
// Sorted by votes, then oldest first when tied.
// fits(idea) tells whether the idea fits in 100 lines (and follows the rules).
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
