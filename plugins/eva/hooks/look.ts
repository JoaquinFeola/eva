import type { ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// Bluish graphite with a cyan accent: an instrument console, dark mode only.
const { theme, problems } = makeColors({
  label: 'EVA',
  only: 'dark',
  roles: { accent: '#22d3ee', danger: '#f43f5e', success: '#34d399', warning: '#fbbf24', pro: '#93c5fd' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0a0e13',
        'surface-1': '#0f151c',
        'surface-2': '#141b24',
        'surface-3': '#18202a',
        'text-primary': '#e6edf3',
        'text-secondary': '#b3c0cc',
        'text-muted': '#8d9aa7',
      },
    },
  },
  codeTheme: { dark: 'nord' },
})

export const LOOK_PROBLEMS = problems

// A faint grid and a slow scan line. No images or fonts: pure vector.
export const SCENE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<style>
.scan { animation: scan 14s linear infinite; }
.blip { animation: blip 6s ease-in-out infinite; }
@keyframes scan { from { transform: translateY(-120px); } to { transform: translateY(1120px); } }
@keyframes blip { 0%, 100% { opacity: 0.15; } 50% { opacity: 0.5; } }
</style>
<defs>
<pattern id="g" width="40" height="40" patternUnits="userSpaceOnUse">
<path d="M40 0H0V40" fill="none" stroke="#22d3ee" stroke-opacity="0.06" stroke-width="1"/>
</pattern>
<pattern id="G" width="200" height="200" patternUnits="userSpaceOnUse">
<path d="M200 0H0V200" fill="none" stroke="#22d3ee" stroke-opacity="0.10" stroke-width="1"/>
</pattern>
<linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#22d3ee" stop-opacity="0"/>
<stop offset="1" stop-color="#22d3ee" stop-opacity="0.07"/>
</linearGradient>
</defs>
<rect width="1600" height="1000" fill="#0a0e13"/>
<rect width="1600" height="1000" fill="url(#g)"/>
<rect width="1600" height="1000" fill="url(#G)"/>
<g class="scan"><rect y="-120" width="1600" height="120" fill="url(#s)"/><rect y="0" width="1600" height="1" fill="#22d3ee" fill-opacity="0.18"/></g>
<circle class="blip" cx="1400" cy="200" r="2" fill="#22d3ee" opacity="0.3"/>
<circle class="blip" cx="200" cy="800" r="2" fill="#22d3ee" opacity="0.3"/>
</svg>`

const BASE: ThemeSetArgs = {
  colors: theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: 'eva-grid', glass: { blur: 12, tint: '#0a0e13', opacity: 0.72 } },
}

export const LOOK: ThemeSetArgs = {
  ...BASE,
  style: {
    UserMessage: { backgroundColor: '#141b24', borderColor: '#1f5f6b', borderWidth: 1, radius: 4, paddingX: 14, paddingY: 10 },
    ToolUse: { fontFamily: ['mono'], color: '#b3c0cc', backgroundColor: '#0f151c', radius: 3, paddingX: 8 },
  },
}

// If this app version does not take `style`, the look without message styles.
export const LOOK_PLAIN = BASE
