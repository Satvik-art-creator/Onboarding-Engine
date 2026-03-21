// TODO: Phase 2 — Validate seed data integrity before demo
// Run: npm run validate
//
// Checks:
//   - unique skillId and canonicalName
//   - no duplicate aliases across skills
//   - every course.skillsCovered ref exists in skills
//   - every course.prerequisites ref exists in courses
//   - no prerequisite cycles
//   - no chain depth > 3
//   - every role template skill exists in taxonomy
