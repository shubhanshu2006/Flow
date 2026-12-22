import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Flow',
    description: 'Inspect the current page from a keyboard-first command palette.',
    minimum_chrome_version: '120',
    permissions: ['activeTab', 'scripting', 'storage'],
    commands: {
      'open-palette': {
        suggested_key: { default: 'Ctrl+Shift+K' },
        description: 'Open the Flow command palette',
      },
    },
  },
});
