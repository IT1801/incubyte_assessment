/** Encodes .claude/BOUNDARIES.md for the backend modules. */
const modules = ['auth', 'events', 'bookings'];
const allowedImports = {
  shared: [],
  auth: ['shared'],
  events: ['shared', 'auth'],
  bookings: ['shared', 'auth', 'events'],
};

const moduleRules = ['shared', ...modules].map((name) => {
  const forbidden = ['shared', ...modules].filter(
    (other) => other !== name && !allowedImports[name].includes(other),
  );
  return {
    name: `${name}-may-only-import-${allowedImports[name].join('-and-') || 'nothing'}`,
    comment: `src/${name} may import only: ${allowedImports[name].join(', ') || 'no other module'}`,
    severity: 'error',
    from: { path: `^src/${name}/` },
    to: { path: `^src/(${forbidden.join('|')})/` },
  };
});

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
    ...moduleRules,
    {
      name: 'no-module-imports-app',
      severity: 'error',
      comment: 'app.ts is the composition root; no module may import it',
      from: { path: '^src/(shared|auth|events|bookings)/' },
      to: { path: '^src/app\\.ts$' },
    },
  ],
  options: {
    tsConfig: { fileName: 'tsconfig.json' },
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '\\.test\\.ts$' },
  },
};
