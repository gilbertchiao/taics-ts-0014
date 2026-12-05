import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// base 對應 GitHub Pages 專案頁面的子路徑（https://<帳號>.github.io/taics-ts-0014/）
export default defineConfig({
  base: '/taics-ts-0014/',
  plugins: [vue()],
});
