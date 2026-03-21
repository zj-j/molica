import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'url'
import path from 'path'

export default defineConfig({
    test: {
        environment: 'jsdom',
        globals: true,
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, 'src'),
        }
    }
})
