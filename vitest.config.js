import { defineConfig } from 'vitest/config';

export default defineConfig({
  // `specimens/` holds no product code — it is the review page — but the two pure modules
  // behind it (`modeDiff`, `sampleEdits`) decide what that page claims about the panel, and
  // a review instrument that is wrong is worse than none.
  test: { environment: 'node', include: ['{src,specimens}/**/*.test.js'] },
});
