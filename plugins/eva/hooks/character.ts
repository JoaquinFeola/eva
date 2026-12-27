import type { Mood } from '../types'

// EVA's character: the ball of yarn that keeps the thread of your work. The bow on her head is the knot you tie
// so as not to forget. The site draws the same one (site/page.html). Pure vector.
const BODY = `<path d="M120.0 70.0C106.7 41.5 76.3 37.7 78.2 58.6C80.1 75.7 104.8 77.6 120.0 70.0C133.3 41.5 163.7 37.7 161.8 58.6C159.9 75.7 135.2 77.6 120.0 70.0" fill="none" stroke="#ffd98a" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><circle cx="120" cy="140" r="72" fill="#ffd98a"/><path d="M83.6 85.7L85.1 94.7L85.8 103.9L86.0 113.1L85.4 122.2L84.2 131.3L82.3 140.1L79.7 148.6L76.6 156.6L72.9 164.2L68.6 171.1L63.9 177.4L63.9 177.4" fill="none" stroke="#e0a94a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M70.1 94.7L70.8 103.9L71.0 113.1L70.4 122.2L69.2 131.3L67.3 140.1L64.7 148.6L61.6 156.6L57.9 164.2L57.9 164.2" fill="none" stroke="#e0a94a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M55.7 119.2L54.6 128.3L53.0 137.2L52.3 140.1" fill="none" stroke="#e0a94a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M89.7 198.4L98.1 194.0L107.1 190.2L116.5 187.1L126.4 184.7L136.6 183.1L147.0 182.2L157.5 182.0L167.9 182.7L171.4 183.1" fill="none" stroke="#e0a94a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M107.4 205.8L116.0 201.6L125.2 198.1L134.8 195.2L144.8 193.1L155.1 191.7L162.0 191.2" fill="none" stroke="#e0a94a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M171.4 97.7L163.0 96.6L154.7 95.0L146.6 92.6L139.0 89.7L131.8 86.2L125.1 82.1L119.1 77.5L113.7 72.4L113.7 72.4" fill="none" stroke="#e0a94a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`

const FACES: Record<Mood, string> = {
  waiting: `<g class="eyes"><ellipse cx="102" cy="138" rx="9" ry="14" fill="#0c1438"/><ellipse cx="146" cy="138" rx="9" ry="14" fill="#0c1438"/><circle cx="105" cy="132" r="3.5" fill="#f4ecd8"/><circle cx="149" cy="132" r="3.5" fill="#f4ecd8"/></g><path d="M117 156Q124 162 131 156" fill="none" stroke="#0c1438" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
  working: `<g class="eyes"><ellipse cx="110" cy="143" rx="9" ry="10" fill="#0c1438"/><ellipse cx="154" cy="143" rx="9" ry="10" fill="#0c1438"/><circle cx="115" cy="142" r="3" fill="#f4ecd8"/><circle cx="159" cy="142" r="3" fill="#f4ecd8"/></g><path d="M99 131H121M143 131H165" fill="none" stroke="#0c1438" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
  tangled: `<ellipse cx="110" cy="140" rx="10" ry="13" fill="#0c1438"/><ellipse cx="154" cy="140" rx="10" ry="13" fill="#0c1438"/><circle cx="115" cy="137" r="3.5" fill="#f4ecd8"/><circle cx="159" cy="137" r="3.5" fill="#f4ecd8"/><path d="M96 123L116 116M168 123L148 116" fill="none" stroke="#0c1438" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="132" cy="160" r="4.500" fill="#0c1438"/>`,
  done: `<path d="M92 142Q102 128 112 142M136 142Q146 128 156 142M115 153Q124 164 133 153" fill="none" stroke="#0c1438" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
}

// Her thread says it too: loose, laid out in lines while she works, knotted when something failed.
const THREADS: Record<Mood, string> = {
  waiting: `M166 180L180 192C200 214 224 212 246 206`,
  working: `M166 180L180 192C198 212 212 208 232 208H300C318 208 318 182 300 182H238C220 182 220 156 238 156H284`,
  tangled: `M166 180L180 192C204 218 232 202 256 186C302 156 282 118 250 136C218 154 242 196 276 184C312 170 288 128 260 128C226 128 228 174 264 166C296 158 306 196 320 192`,
  done: `M166 180L180 192C200 214 224 212 246 206`,
}

const MOTION: Record<Mood, string> = {
  waiting: '.eyes { transform-box: fill-box; transform-origin: center; animation: m 5s infinite; } @keyframes m { 0%, 94%, 100% { transform: none; } 97% { transform: scaleY(0.1); } }',
  working: '.thread { stroke-dasharray: 340; animation: m 2.4s ease-in-out infinite alternate; } @keyframes m { from { stroke-dashoffset: 230; } to { stroke-dashoffset: 0; } }',
  tangled: '.eva { transform-origin: 120px 212px; animation: m 0.5s ease-in-out 4 alternate; } @keyframes m { from { transform: rotate(-4deg); } to { transform: rotate(4deg); } }',
  done: '.eva { animation: m 0.35s ease-out 4 alternate; } @keyframes m { to { transform: translateY(-14px); } }',
}

export const MOOD_TEXT: Record<Mood, { alt: string; face: string }> = {
  waiting: { alt: 'EVA is waiting for you', face: '(•‿•)~' },
  working: { alt: 'EVA is working', face: '(•_•)≈' },
  tangled: { alt: 'EVA hit an error', face: '(•o•)@' },
  done: { alt: 'EVA is done', face: '(^‿^)~' },
}

export const character = (mood: Mood) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="40 14 290 204"><style>@media (prefers-reduced-motion: no-preference) { ${MOTION[mood]} }</style>` +
  `<g class="eva"><path class="thread" d="${THREADS[mood]}" fill="none" stroke="#ffd98a" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>${BODY}${FACES[mood]}</g></svg>`
