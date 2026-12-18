import { defineConfig } from 'vite-plus'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  resolve: {
    alias: {
      '@': new URL('./src', import.meta.url).pathname,
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string): string | undefined {
          switch (true) {
            case id.includes('theme-light'):
              return 'theme-light'
            case id.includes('theme-dark'):
              return 'theme-dark'
            case (/\.(woff2?|ttf|otf|eot)(\?.*)?$/i.test(id)):
              return 'fonts'
            case id.includes('/src/assets/'):
              return 'assets'
            default:
              return undefined;
          }
      },
    },
  },
}
})
