import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'path';

// Dates : mêmes résultats en local et en CI (frise, mois, libellés).
process.env.TZ = 'Europe/Paris';

export default defineConfig({
    plugins: [vue()],
    resolve: {
        alias: {
            '@': resolve(__dirname, 'src'),
        },
    },
    test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: ['./tests/setup.ts'],
        include: [
            'src/**/*.test.ts',
            'src/**/*.spec.ts',
            'tests/**/*.test.ts',
            'tests/**/*.spec.ts',
        ],
        exclude: ['node_modules', 'dist', 'e2e'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'json', 'html'],
            exclude: [
                'node_modules/',
                'tests/',
                'e2e/',
                '*.config.js'
            ]
        }
    }
});
