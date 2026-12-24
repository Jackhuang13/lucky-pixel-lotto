import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

export default defineConfig({
  headLinkOptions: {
    preset: '2023',
  },
  preset: {
    ...minimal2023Preset,
    maskable: {
      sizes: [512],
      padding: 0.15,
      resizeOptions: { background: '#E85D4A' },
    },
    apple: {
      sizes: [180],
      padding: 0.1,
      resizeOptions: { background: '#E85D4A' },
    },
  },
  images: ['public/logo.svg'],
});
