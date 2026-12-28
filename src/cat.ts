const INK = '#3A2A22';
const CREAM = '#FFF8EC';
let artCounter = 0;

const HEAD = 'M220 64 C246 64 264 83 285 110 L334 172 C360 205 344 232 306 236 L134 236 C96 232 80 205 106 172 L155 110 C176 83 194 64 220 64 Z';

/** The onigiri-shaped cat peeking over a plate. Pure inline SVG so it also works offline. */
export function catSVG(expression = 'idle', className = ''): string {
  const clip = `cat-head-${++artCounter}`;
  return `
<svg class="cat-art ${className}" data-expression="${expression}" viewBox="0 0 440 360" role="img" aria-label="趴在盘沿上看饭的小猫饭团">
  <defs><clipPath id="${clip}"><path d="${HEAD}"/></clipPath></defs>
  <g class="cat-tail">
    <path d="M326 300 C392 308 428 270 409 228 C399 206 369 204 362 225 C357 241 373 251 387 240" fill="none" stroke="${INK}" stroke-width="33" stroke-linecap="round"/>
    <path d="M326 300 C392 308 428 270 409 228 C399 206 369 204 362 225 C357 241 373 251 387 240" fill="none" stroke="${CREAM}" stroke-width="23" stroke-linecap="round"/>
  </g>
  <g class="cat-body">
    <path d="M149 197 C129 238 131 288 164 307 L276 307 C309 288 311 238 291 197 Z" fill="${CREAM}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
  </g>
  <g class="cat-ears">
    <path d="M119 142 C112 108 102 78 102 64 C102 54 111 52 120 57 L179 94 Z" fill="${CREAM}" stroke="${INK}" stroke-width="5.5" stroke-linejoin="round"/>
    <path d="M125 122 C121 102 115 83 114 72 C114 67 118 66 123 69 L162 94 Z" fill="#F5B7A4"/>
    <path d="M321 94 L380 57 C389 52 398 54 398 64 C398 78 388 108 381 142 Z" fill="${CREAM}" stroke="${INK}" stroke-width="5.5" stroke-linejoin="round"/>
    <path d="M315 94 L355 69 C360 66 364 67 364 72 C363 83 357 102 353 122 Z" fill="#F5B7A4"/>
  </g>
  <g class="cat-head">
    <path d="${HEAD}" fill="${CREAM}" stroke="${INK}" stroke-width="5.5" stroke-linejoin="round"/>
    <g clip-path="url(#${clip})">
      <path d="M270 82 C296 66 344 84 357 134 C364 158 344 173 319 163 C297 143 279 112 270 82 Z" fill="#F0AE69"/>
      <path d="M126 93 C109 99 108 129 122 147 C138 139 143 111 126 93 Z" fill="#F0AE69"/>
      <path d="M144 71 C158 67 172 76 180 89 C166 96 151 88 144 71 Z" fill="#E59B52" opacity=".7"/>
    </g>
    <path d="M300 127 C312 136 317 148 316 158 C306 154 298 143 300 127 Z" fill="${INK}" opacity=".82"/>
    <path d="M154 127 C142 136 137 148 138 158 C148 154 156 143 154 127 Z" fill="${INK}" opacity=".82"/>
  </g>
  <g class="cat-face">
    <g class="brows"><path d="M240 131 Q259 121 276 131" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/></g>
    <g class="eyes eyes-open">
      <g class="eye eye-l">
        <ellipse cx="181" cy="158" rx="12.5" ry="16" fill="${INK}"/>
        <circle cx="185" cy="152" r="4.2" fill="#FFFDF8"/>
        <circle cx="177" cy="165" r="1.8" fill="#FFFDF8" opacity=".7"/>
      </g>
      <g class="eye eye-r">
        <ellipse cx="259" cy="158" rx="12.5" ry="16" fill="${INK}"/>
        <circle cx="263" cy="152" r="4.2" fill="#FFFDF8"/>
        <circle cx="255" cy="165" r="1.8" fill="#FFFDF8" opacity=".7"/>
      </g>
    </g>
    <g class="eyes eyes-happy">
      <path d="M162 161 Q181 139 200 161" fill="none" stroke="${INK}" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M240 161 Q259 139 278 161" fill="none" stroke="${INK}" stroke-width="6.5" stroke-linecap="round"/>
    </g>
    <g class="eyes eyes-wink">
      <path d="M240 161 Q259 139 278 161" fill="none" stroke="${INK}" stroke-width="6.5" stroke-linecap="round"/>
    </g>
    <ellipse cx="151" cy="183" rx="17" ry="9" fill="#F5A891" opacity=".72"/>
    <ellipse cx="289" cy="183" rx="17" ry="9" fill="#F5A891" opacity=".72"/>
    <path d="M212 175 Q220 170 228 175 Q226 183 220 184 Q214 183 212 175 Z" fill="#E6816D"/>
    <path d="M220 184 Q220 193 209 195 M220 184 Q220 193 231 195" fill="none" stroke="${INK}" stroke-width="3.8" stroke-linecap="round"/>
    <g stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".8">
      <path d="M148 169 L95 158"/><path d="M149 181 L92 186"/>
      <path d="M292 169 L345 158"/><path d="M291 181 L348 186"/>
    </g>
  </g>
  <g class="cat-plate">
    <ellipse cx="220" cy="329" rx="171" ry="17" fill="#DCC6A9" opacity=".55"/>
    <ellipse cx="220" cy="287" rx="175" ry="48" fill="#FFFDF8" stroke="${INK}" stroke-width="5"/>
    <ellipse cx="220" cy="283" rx="142" ry="33" fill="#F7E7D1"/>
    <path d="M92 280 C130 253 310 253 348 280" fill="none" stroke="#E9D6BB" stroke-width="3" stroke-linecap="round"/>
  </g>
  <g class="cat-food">
    <path d="M168 291 Q191 245 220 237 Q250 245 273 291 Q222 310 168 291 Z" fill="#FFFEF9" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <rect x="208" y="265" width="25" height="27" rx="5" fill="#344C42"/>
    <g>
      <circle cx="276" cy="272" r="13" fill="#7DA26B" stroke="${INK}" stroke-width="3.5"/>
      <circle cx="271" cy="267" r="4.5" fill="#9BBC86"/><circle cx="282" cy="274" r="4.5" fill="#5F8A58"/>
    </g>
    <ellipse cx="175" cy="278" rx="15" ry="9" fill="#F07A4C" stroke="${INK}" stroke-width="3.5"/>
    <path d="M168 277 Q175 270 183 277" fill="none" stroke="#FFB18B" stroke-width="3" stroke-linecap="round"/>
  </g>
  <g class="cat-paws">
    <rect x="128" y="263" width="44" height="32" rx="16" fill="${CREAM}" stroke="${INK}" stroke-width="5"/>
    <path d="M143 284v6M157 284v6" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".75"/>
    <rect x="268" y="263" width="44" height="32" rx="16" fill="${CREAM}" stroke="${INK}" stroke-width="5"/>
    <path d="M283 284v6M297 284v6" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".75"/>
  </g>
  <g class="cat-sparkles" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="m389 106 4 10 10 4-10 4-4 10-4-10-10-4 10-4 4-10Z" fill="#F6C453" stroke="${INK}" stroke-width="3"/>
    <path d="m63 117 2.7 6.8 6.8 2.7-6.8 2.7L63 136l-2.7-6.8-6.8-2.7 6.8-2.7L63 117Z" fill="#7DA26B" stroke="${INK}" stroke-width="2.6"/>
    <circle cx="365" cy="275" r="4" fill="#F6C453" stroke="${INK}" stroke-width="2.5"/>
  </g>
</svg>`;
}

/** Tiny brand mark used in the header, footer and share card. */
export function brandMark(size = 36): string {
  return `<svg class="brand-mark" width="${size}" height="${size}" viewBox="0 0 44 44" aria-hidden="true">
    <rect x="1.5" y="1.5" width="41" height="41" rx="14" fill="#F26B3A"/>
    <path d="M12.5 17.5 11 8.2c-.3-2 1.5-2.6 3-1.5l6.3 4.4Z" fill="#FFF8EC" stroke="#3A2A22" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="m31.5 17.5 1.5-9.3c.3-2-1.5-2.6-3-1.5l-6.3 4.4Z" fill="#FFF8EC" stroke="#3A2A22" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M22 11c7.4 0 12.3 8.2 12.3 15.1 0 5.7-4.2 8.1-12.3 8.1s-12.3-2.4-12.3-8.1C9.7 19.2 14.6 11 22 11Z" fill="#FFF8EC" stroke="#3A2A22" stroke-width="2.5"/>
    <circle cx="17.3" cy="22.7" r="1.8" fill="#3A2A22"/><circle cx="26.7" cy="22.7" r="1.8" fill="#3A2A22"/>
    <path d="M19.8 26.4q2.2 2.2 4.4 0" fill="none" stroke="#3A2A22" stroke-width="2" stroke-linecap="round"/>
    <path d="M8.8 28.2c6.8-2.5 19.6-2.5 26.4 0" fill="none" stroke="#F26B3A" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`;
}
