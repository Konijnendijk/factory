import { readFileSync } from 'node:fs';
import { runChecks } from './core.mjs';

const taskPath = process.argv[2] ?? '';
if (!/^bootstrap\/\.factory-local\/jobs\/[0-9a-f]{16}-[A-Za-z0-9]+\/task\.json$/.test(taskPath)) throw new Error('Run from the Factory control workspace with a prepared task path');
runChecks(JSON.parse(readFileSync(taskPath, 'utf8')));
