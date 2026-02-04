/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        orange: 'var(--color-orange)',
        'orange-600': '#e66511', // A slightly darker shade of #ed7424 for hover
      },
      backgroundColor: {
        'navy-dark': 'var(--color-navy-dark)',
        'navy-medium': 'var(--color-navy-medium)',
        'navy-light': 'var(--color-navy-light)',
      },
      textColor: {
        'slate-light': 'var(--color-slate-light)',
        'slate-dark': 'var(--color-slate-dark)',
        'off-white': 'var(--color-off-white)',
        'accent-blue': 'var(--color-accent-blue)',
      },
    },
  },
  plugins: [],
}
