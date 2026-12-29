// Storybook for @askzayden/react. Not part of the workspace install (it is large): run it with
//   npx storybook@latest dev -p 6106   from packages/react, on a machine with disk to spare.
const config = { stories: ['../stories/*.stories.tsx'], framework: { name: '@storybook/react-vite', options: {} } };
export default config;
