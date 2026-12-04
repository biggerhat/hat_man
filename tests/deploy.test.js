const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('the Forge update script is valid bash, stops on the first error and restarts last', () => {
	const check = spawnSync('bash', ['-n', path.join(root, 'deploy', 'forge.sh')], { encoding: 'utf8' });
	assert.equal(check.status, 0, check.stderr);

	const script = read('deploy/forge.sh');
	assert.match(script, /set -euo pipefail/);
	const order = ['git pull --ff-only', 'npm ci --omit=dev', 'npm run deploy', 'supervisorctl restart'].map((step) => script.indexOf(step));
	assert.ok(order.every((at) => at !== -1), 'a step is missing');
	assert.deepEqual(order, [...order].sort((a, b) => a - b), 'steps are out of order');
	assert.equal(JSON.parse(read('package.json')).scripts.update, 'bash deploy/forge.sh');
});

test('every variable in .env.example is documented in the README', () => {
	const names = read('.env.example').split('\n').map((line) => /^([A-Z_]+)=/.exec(line)?.[1]).filter(Boolean);
	assert.ok(names.length >= 4);
	const readme = read('README.md');
	for (const name of names) assert.ok(readme.includes(`\`${name}\``), `${name} is not in the README`);
});

test('a failed slash command registration makes the deploy script fail', () => {
	const source = read('deploy-commands.js');
	assert.match(source, /process\.exitCode = 1/);
	assert.doesNotMatch(source, /process\.exit\(0\)/);
});
