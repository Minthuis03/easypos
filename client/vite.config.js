// Cấu hình Vite: plugin React (biên dịch JSX) và TailwindCSS.
// Khi chạy "npm run dev" (cổng 5173), mọi request /api được chuyển tiếp sang máy chủ Express ở cổng 3001.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:3001' } },
});
