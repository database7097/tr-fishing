import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        assetFileNames: asset => asset.names.includes('kor.traineddata.gz')
          ? 'assets/[hash]/kor.traineddata.gz' : 'assets/[name]-[hash][extname]',
      },
    },
  },
  plugins: [react()],
})
