process.env.RAYON_NUM_THREADS = process.env.RAYON_NUM_THREADS || '1';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    const backendUrl = env.VITE_BACKEND_URL || (mode === 'development' ? 'http://127.0.0.1:8000' : 'https://workosapi.athul.online');

    return {
        plugins: [react(), tailwindcss()],
        build: {
            rolldownOptions: {
                output: {
                    codeSplitting: {
                        groups: [
                            { name: 'react-vendor', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom)[\\/]/ },
                            { name: 'motion', test: /node_modules[\\/]framer-motion[\\/]/ },
                            { name: 'genai', test: /node_modules[\\/]@google[\\/]genai[\\/]/ },
                            { name: 'porcupine', test: /node_modules[\\/]@picovoice[\\/]/ },
                            { name: 'icons', test: /node_modules[\\/]lucide-react[\\/]/ },
                        ],
                    },
                },
            },
        },
        server: {
            host: '0.0.0.0',
            port: 5173,
            proxy: {
                '/api': {
                    target: backendUrl,
                    changeOrigin: true,
                },
            },
        },
    };
});
