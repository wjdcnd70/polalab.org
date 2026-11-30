# Testing

This site uses Node.js's built-in test runner, so no package installation is needed.

Run the regression tests and source syntax checks before pushing changes:

```sh
npm test
npm run check
```

Add regression cases under `tests/` with filenames ending in `.test.js`. The current suite covers the member login IP allow list, fail-closed menu behavior, the dedicated profile editor page, and the Pages Functions route configuration. When changing other site behavior, add tests for that behavior to the suite.
