import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

// routes.ts reads NODE_ENV when it is evaluated; a query string loads a fresh copy per environment.
// E2E_ISOLATED keeps it on process.env, so no .env file is read.
const routePaths = async (nodeEnv) => {
    const saved = { NODE_ENV: process.env.NODE_ENV, E2E_ISOLATED: process.env.E2E_ISOLATED };
    process.env.NODE_ENV = nodeEnv;
    process.env.E2E_ISOLATED = 'true';
    try {
        const { default: routes } = await import(`../../app/routes.ts?env=${nodeEnv}`);
        return routes.flatMap((entry) => [entry.path, ...(entry.children ?? []).map((child) => child.path)]);
    } finally {
        for (const [key, value] of Object.entries(saved)) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
        }
    }
};

test('the dev InkIt catalogue is never a route of a production build', async () => {
    assert.ok(!(await routePaths('production')).includes('dev/inkit-catalogue'));
    assert.ok((await routePaths('development')).includes('dev/inkit-catalogue'));
});

test('in maintenance every address is the one page, with no route that loads from the API', () => {
    // Its own process: the flag is read once, when the module is first loaded.
    const script = "import('./app/routes.ts').then(({ default: routes }) => console.log(JSON.stringify(routes)))";
    const output = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
        encoding: 'utf8',
        env: { ...process.env, E2E_ISOLATED: 'true', VITE_MAINTENANCE_MODE: 'true' },
    });
    const routes = JSON.parse(output);

    assert.deepEqual(routes.map((entry) => entry.path ?? '/'), ['/', '*']);
    assert.ok(routes.every((entry) => entry.file === 'routes/catch-all.tsx' && !entry.children));
});
