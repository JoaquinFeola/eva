import type { ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// The night of the site (.eva/design/design.md): indigo with a lamp-yellow accent, dark mode only.
const { theme, problems } = makeColors({
  label: 'EVA',
  only: 'dark',
  roles: { accent: '#ffd98a', danger: '#f4637a', success: '#5fd3a0', warning: '#ff8a4c', pro: '#a9b5ec' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0c1438',
        'surface-1': '#111a45',
        'surface-2': '#17214f',
        'surface-3': '#1a2455',
        'text-primary': '#f4f5ff',
        'text-secondary': '#c9d1f7',
        'text-muted': '#a3aedd',
      },
    },
  },
  codeTheme: { dark: 'nord' },
})

export const LOOK_PROBLEMS = problems

// The night of the site: stars, hills and the house that keeps its light on.
// House and moon sit right of the middle, where a narrow window still shows them. Pure vector.
export const SCENE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice">
<style>
.t { animation: t 5s ease-in-out infinite alternate; }
.w { animation: w 9s ease-in-out infinite alternate; }
@keyframes t { to { opacity: 0.2; } }
@keyframes w { to { opacity: 0.75; } }
</style>
<defs>
<linearGradient id="n" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#0c1438"/>
<stop offset="0.65" stop-color="#121c4c"/>
<stop offset="1" stop-color="#22306f"/>
</linearGradient>
<radialGradient id="l">
<stop offset="0" stop-color="#ffd98a" stop-opacity="0.5"/>
<stop offset="0.35" stop-color="#ffd98a" stop-opacity="0.16"/>
<stop offset="1" stop-color="#ffd98a" stop-opacity="0"/>
</radialGradient>
</defs>
<rect width="1600" height="1000" fill="url(#n)"/>
<g fill="#ffffff"><circle cx="197" cy="328" r="0.6" opacity="0.38"/><circle cx="1459" cy="581" r="2.1" opacity="0.38"/><circle cx="1500" cy="357" r="0.9" opacity="0.94"/><circle cx="1450" cy="293" r="2.6" opacity="0.48"/><circle cx="178" cy="524" r="0.7" opacity="0.91"/><circle cx="1594" cy="141" r="1.0" opacity="0.54"/><circle cx="1415" cy="570" r="2.1" opacity="0.79"/><circle cx="17" cy="159" r="1.9" opacity="0.88"/><circle cx="301" cy="620" r="2.1" opacity="0.46"/><circle cx="84" cy="492" r="1.9" opacity="0.65"/><circle cx="209" cy="440" r="0.6" opacity="0.50"/><circle cx="1588" cy="611" r="1.3" opacity="0.88"/><circle cx="1469" cy="128" r="1.0" opacity="0.60"/><circle cx="120" cy="495" r="1.1" opacity="0.60"/><circle cx="1456" cy="436" r="1.6" opacity="0.85"/><circle cx="307" cy="86" r="1.4" opacity="0.71"/><circle cx="1292" cy="624" r="1.3" opacity="0.45"/><circle cx="336" cy="386" r="0.8" opacity="0.76"/><circle cx="1540" cy="513" r="0.9" opacity="0.58"/><circle cx="1532" cy="624" r="0.6" opacity="0.38"/><circle cx="1395" cy="361" r="0.6" opacity="0.90"/><circle cx="1404" cy="74" r="0.6" opacity="0.48"/><circle cx="277" cy="136" r="1.3" opacity="0.73"/><circle cx="280" cy="75" r="1.1" opacity="0.91"/><circle cx="360" cy="372" r="2.5" opacity="0.54"/><circle cx="1471" cy="321" r="0.6" opacity="0.55"/><circle cx="1386" cy="506" r="1.6" opacity="0.71"/><circle cx="123" cy="168" r="1.8" opacity="0.47"/><circle cx="150" cy="403" r="1.7" opacity="0.68"/><circle cx="105" cy="465" r="1.5" opacity="0.38"/></g>
<g fill="#ffffff" class="t"><circle cx="0" cy="589" r="0.9" opacity="0.57"/><circle cx="1503" cy="254" r="0.6" opacity="0.46"/><circle cx="5" cy="584" r="1.6" opacity="0.54"/><circle cx="318" cy="199" r="2.1" opacity="0.88"/><circle cx="1590" cy="270" r="0.8" opacity="0.74"/><circle cx="331" cy="152" r="0.6" opacity="0.76"/><circle cx="1528" cy="351" r="1.4" opacity="0.83"/><circle cx="1531" cy="177" r="1.3" opacity="0.97"/></g>
<path fill="#ffeec4" transform="translate(-190 -20)" d="M1340 128 A62 62 0 1 1 1270 214 A56 56 0 0 0 1340 128Z"/>
<g transform="translate(0 580)">
<path fill="#26336f" d="M0 170 C160 90 300 60 460 140 C600 210 700 90 880 70 C1060 50 1160 170 1310 130 C1430 98 1520 110 1600 150 V420H0Z"/>
<path fill="#1c2759" d="M0 260 C180 170 340 190 520 240 C720 296 860 180 1060 190 C1260 200 1420 280 1600 220 V420H0Z"/>
<path fill="#172050" d="M1130 175 l16 80 h-32zM1353 211 l13 66 h-27zM907 197 l9 45 h-18zM1008 184 l12 61 h-24zM703 216 l7 36 h-14zM1381 214 l13 65 h-26zM1562 232 l10 49 h-20zM1191 183 l16 78 h-31zM914 178 l13 64 h-25zM317 236 l9 46 h-18zM715 196 l11 55 h-22zM76 209 l12 61 h-24zM1249 194 l15 74 h-30zM136 226 l10 49 h-20zM983 190 l11 54 h-22zM508 223 l10 48 h-19zM117 222 l10 52 h-21zM691 188 l13 64 h-26zM806 184 l12 60 h-24zM691 189 l13 64 h-25zM1437 202 l16 79 h-31zM740 175 l15 73 h-29zM1570 215 l13 65 h-26zM647 193 l13 64 h-26zM84 222 l10 48 h-19zM45 193 l15 74 h-30zM179 232 l9 46 h-18zM1066 204 l9 45 h-18zM436 236 l8 41 h-17zM1216 215 l10 49 h-20zM999 175 l14 70 h-28zM23 191 l15 73 h-29zM1458 211 l14 70 h-28zM1526 244 l8 38 h-15zM290 245 l7 37 h-15zM1573 223 l11 57 h-23zM442 217 l12 59 h-24zM1337 208 l14 68 h-27zM1265 234 l7 35 h-14zM183 215 l13 63 h-25zM1199 224 l8 39 h-16zM460 222 l11 54 h-21zM1232 200 l13 66 h-26zM1010 203 l8 42 h-17zM1489 201 l16 81 h-32zM989 176 l14 68 h-27z"/>
<path fill="#0f1740" d="M0 330 C220 280 420 270 640 310 C900 356 1160 290 1600 330 V420H0ZM256 217 l22 110 h-44zM255 254 l15 74 h-29zM1115 271 l16 79 h-31zM742 222 l23 117 h-47zM717 250 l17 87 h-35zM1057 293 l11 57 h-23zM274 264 l13 63 h-25zM1341 270 l15 73 h-29zM1593 244 l17 87 h-35zM206 246 l17 83 h-33zM813 291 l10 51 h-21zM867 240 l21 105 h-42zM695 272 l13 65 h-26zM107 240 l19 93 h-37zM697 278 l12 59 h-24zM1332 292 l10 52 h-21zM1460 238 l20 99 h-40zM1424 244 l19 95 h-38zM1091 243 l21 107 h-43zM440 231 l19 96 h-38zM745 289 l10 50 h-20zM196 273 l11 56 h-23zM94 248 l17 85 h-34zM191 264 l13 65 h-26zM578 237 l19 94 h-38zM391 259 l13 67 h-27zM1146 249 l20 101 h-40zM1089 242 l22 108 h-43zM288 258 l14 69 h-28zM875 268 l16 78 h-31zM947 270 l16 78 h-31zM881 236 l22 109 h-44zM1364 264 l16 78 h-31zM574 215 l23 116 h-46z"/>
<g transform="translate(330 -2)">
<path fill="#0a1030" d="M742 346v-96l58-42 58 42v96zM838 206h14v34h-14z"/>
<g class="w">
<rect x="782" y="258" width="36" height="34" rx="3" fill="#ffd98a"/>
<path stroke="#0a1030" stroke-width="3" d="M800 258v34M782 275h36"/>
<circle cx="800" cy="275" r="150" fill="url(#l)"/>
</g>
</g>
</g>
</svg>`

const BASE: ThemeSetArgs = {
  colors: theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: 'eva-night', glass: { blur: 6, tint: '#0c1438', opacity: 0.6 } },
}

export const LOOK: ThemeSetArgs = {
  ...BASE,
  style: {
    UserMessage: { backgroundColor: '#1b2659', borderColor: '#3d4d95', borderWidth: 1, radius: 14, paddingX: 14, paddingY: 10 },
    ToolUse: { fontFamily: ['mono'], color: '#c9d1f7', backgroundColor: '#111a45', radius: 8, paddingX: 8 },
  },
}

// If this app version does not take `style`, the look without message styles.
export const LOOK_PLAIN = BASE
