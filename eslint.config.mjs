import nextVitals from 'eslint-config-next/core-web-vitals';

const reactHooks = nextVitals.find(config => config.plugins?.['react-hooks']).plugins['react-hooks'];
// The React Compiler checks came with Next.js 16, and this project does not use the compiler.
const compilerRules = Object.keys(reactHooks.rules)
  .filter(rule => !['rules-of-hooks', 'exhaustive-deps'].includes(rule))
  .map(rule => [`react-hooks/${rule}`, 'off']);

const config = [...nextVitals, { plugins: { 'react-hooks': reactHooks }, rules: Object.fromEntries(compilerRules) }];
export default config;
