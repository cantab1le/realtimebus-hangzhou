import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
  ],
  server: {
    // 监听所有网卡地址，方便局域网 / 其它设备访问
    host: '0.0.0.0',
    // 如需固定端口可解开下面一行并修改端口号
    port: 1145,
  },
})
