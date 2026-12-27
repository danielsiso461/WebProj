import { defineConfig } from 'vite';
export default defineConfig({
    publicDir: false,
    esbuild: { jsx: 'automatic' },
    server: {
        fs: { deny: ['**/.private/**', '**/.env*', '**/.git/**', '**/*.{crt,pem,sqlite*}'] },
        proxy: { '/api': { target: 'http://127.0.0.1:4173', changeOrigin: false } },
    },
    build: { assetsInlineLimit: 0 },
});
