import next from 'eslint-config-next'

const config = [
  ...next,
  {
    rules: {
      '@next/next/no-img-element': 'off',
      'react/no-unescaped-entities': 'off',
      // These compiler rules flag legitimate server-side clock reads and
      // client-only hydration patterns used by the app.
      'react-hooks/purity': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
]

export default config
