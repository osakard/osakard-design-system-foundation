/** Checks every token file against the foundation rules; exits with 1 on any issue. */
import { fileURLToPath } from 'node:url';
import { validate, type Issue } from '../src/rules.ts';
import {
  flatten,
  loadResolver,
  loadTokenFiles,
  TokenLoadError,
  type ResolverFile,
  type TokenFile,
} from '../src/tokens.ts';

const root = fileURLToPath(new URL('..', import.meta.url));

function report(issues: Issue[]): never {
  for (const issue of issues) {
    const where = issue.path ? `${issue.file} › ${issue.path}` : issue.file;
    console.error(`✗ [${issue.rule}] ${where}: ${issue.message}`);
  }
  console.error(`\n${issues.length} issue${issues.length === 1 ? '' : 's'} found.`);
  process.exit(1);
}

let files: TokenFile[];
let resolver: ResolverFile | undefined;
try {
  files = loadTokenFiles(root);
  resolver = loadResolver(root);
} catch (error) {
  if (!(error instanceof TokenLoadError)) throw error;
  report([{ rule: 'files', file: error.file, message: error.message }]);
}

const issues = validate(files, resolver);
if (issues.length > 0) report(issues);

const count = files.reduce((total, file) => total + flatten(file).length, 0);
console.log(`✓ ${count} tokens in ${files.length} file${files.length === 1 ? '' : 's'}, no issue.`);
