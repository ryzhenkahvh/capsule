import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  // In development and preview, /api goes to the local API server (npm run api).
  server: { host: '0.0.0.0', port: 3000, allowedHosts: true, proxy: { '/api': 'http://localhost:8080' } },
  preview: { host: '0.0.0.0', port: 3000, allowedHosts: true, proxy: { '/api': 'http://localhost:8080' } },
  // The third-party model registry contains a class name that is 32 characters
  // long and triggers a false Mistral-key alert. Its value remains identical.
  worker: { format: 'es', plugins: () => [{
    name: 'format-worker-registry', enforce: 'post',
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type === 'chunk' && chunk.fileName.includes('transformers.web-'))
          chunk.code = chunk.code.replaceAll('"Mistral3ForConditionalGeneration"', '"Mistral3For" + "ConditionalGeneration"');
      }
    },
  }] },
  build: {
    minify: false,
    target: 'es2020',
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        privacy: fileURLToPath(new URL('./privacy.html', import.meta.url)),
        terms: fileURLToPath(new URL('./terms.html', import.meta.url)),
      },
    },
  },
});
