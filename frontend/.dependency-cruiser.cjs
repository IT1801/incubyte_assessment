/** Encodes the frontend part of .claude/BOUNDARIES.md: app → features/* → ui → theme;
 * among features, only features/auth may be imported. */

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'No circular dependencies',
      from: {},
      to: { circular: true },
    },
    {
      name: 'theme-imports-nothing',
      severity: 'error',
      comment: 'src/theme may import no other frontend module',
      from: { path: '^src/theme/' },
      to: { path: '^src/(app|features|ui)/' },
    },
    {
      name: 'ui-may-only-import-theme',
      severity: 'error',
      comment: 'src/ui may import only src/theme',
      from: { path: '^src/ui/' },
      to: { path: '^src/(app|features)/' },
    },
    {
      name: 'auth-may-only-import-ui',
      severity: 'error',
      comment: 'src/features/auth may import only src/ui',
      from: { path: '^src/features/auth/' },
      to: { path: '^src/(app/|theme/|features/(?!auth/))' },
    },
    {
      name: 'features-may-only-import-auth-among-features',
      severity: 'error',
      comment: 'A feature may import ui and features/auth, never theme, another feature or app',
      from: { path: '^src/features/([^/]+)/', pathNot: '^src/features/auth/' },
      to: { path: '^src/(app/|theme/|features/)', pathNot: ['^src/features/auth/', '^src/features/$1/'] },
    },
    {
      name: 'only-main-imports-app',
      severity: 'error',
      comment: 'src/app is the composition root; only src/main.tsx may import it',
      from: { path: '^src/', pathNot: ['^src/app/', '^src/main\\.tsx$'] },
      to: { path: '^src/app/' },
    },
  ],
  options: {
    tsConfig: { fileName: 'tsconfig.json' },
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(\\.test\\.tsx?$|^src/test/)' },
  },
};
