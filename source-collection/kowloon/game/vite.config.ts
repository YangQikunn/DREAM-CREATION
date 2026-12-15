import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  cacheDir: '.cache/vite-dev',
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'webgl', test: /three[\\/]build[\\/]three\.module/ },
            { name: 'geometry', priority: 10, test: /three[\\/]build[\\/]three\.core/ },
          ],
        },
      },
    },
  },
  server: { port: 5189, watch: { ignored: ['**/.cache/**'] } },
})
