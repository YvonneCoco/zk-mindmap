import { build } from 'esbuild';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = await mkdtemp(path.join(tmpdir(), 'zk-mindmap-tests-'));
try {
	const files = (await readdir(path.join(root, 'tests'))).filter(file => file.endsWith('.test.ts'));
	await build({
		entryPoints: files.map(file => path.join(root, 'tests', file)),
		outdir: output, outExtension: { '.js': '.cjs' },
		bundle: true, platform: 'node', format: 'cjs', target: 'node18',
		plugins: [{
			name: 'host-test-doubles',
			setup(builder) {
				builder.onResolve({ filter: /^(obsidian|markmap-view)$/ }, args => ({
					path: path.join(root, 'tests/support', args.path === 'obsidian' ? 'obsidian.ts' : 'markmap.ts'),
				}));
			},
		}],
	});
	const result = spawnSync(process.execPath, ['--test', ...files.map(file => path.join(output, file.replace('.ts', '.cjs')))], { stdio: 'inherit' });
	if (result.error) throw result.error;
	process.exitCode = result.status ?? 1;
} finally {
	await rm(output, { recursive: true, force: true });
}
