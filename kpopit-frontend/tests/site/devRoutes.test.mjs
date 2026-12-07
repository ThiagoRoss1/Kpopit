import test from 'node:test';
import assert from 'node:assert/strict';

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
