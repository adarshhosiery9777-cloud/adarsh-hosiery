// Editorial vector product artwork generator so every hosiery SKU renders
// sharply and instantaneously without depending on external image CDNs.
// Admin can replace any image with uploaded product photography anytime.

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export function createProductArt(
  kind:
    | 'vest'
    | 'brief'
    | 'trunk'
    | 'socks'
    | 'tshirt'
    | 'track'
    | 'thermal'
    | 'camisole'
    | 'legging'
    | 'kids'
    | 'handkerchief'
    | 'boxer',
  bgHex: string,
  accentHex: string,
  label: string,
  badge?: string
): string {
  const shapes: Record<typeof kind, string> = {
    vest: `<path d="M128 72 L158 72 C164 98 184 114 200 114 C216 114 236 98 242 72 L272 72 L278 138 L266 156 L266 294 L134 294 L134 156 L122 138 Z" fill="#ffffff" stroke="${accentHex}" stroke-width="5" stroke-linejoin="round"/>
           <path d="M158 72 C164 114 236 114 242 72" fill="none" stroke="${accentHex}" stroke-width="3" opacity="0.35"/>
           <line x1="134" y1="268" x2="266" y2="268" stroke="${accentHex}" stroke-width="2" stroke-dasharray="6 5" opacity="0.4"/>
           <rect x="176" y="130" width="48" height="18" rx="4" fill="${accentHex}" opacity="0.12"/>`,
    brief: `<path d="M108 118 L292 118 L292 152 L226 244 L174 244 L108 152 Z" fill="#ffffff" stroke="${accentHex}" stroke-width="5" stroke-linejoin="round"/>
            <rect x="108" y="114" width="184" height="22" rx="4" fill="${accentHex}"/>
            <path d="M170 136 C172 178 182 212 200 244 M230 136 C228 178 218 212 200 244" fill="none" stroke="${accentHex}" stroke-width="2.5" opacity="0.4"/>`,
    trunk: `<path d="M112 112 L288 112 L292 252 L212 252 L200 202 L188 252 L108 252 Z" fill="#ffffff" stroke="${accentHex}" stroke-width="5" stroke-linejoin="round"/>
            <rect x="112" y="108" width="176" height="24" rx="4" fill="${accentHex}"/>
            <text x="200" y="124" font-family="sans-serif" font-size="11" font-weight="700" fill="#fff" text-anchor="middle" letter-spacing="2">ADARSH</text>
            <path d="M112 232 L188 232 M212 232 L288 232" stroke="${accentHex}" stroke-width="2" stroke-dasharray="5 4" opacity="0.45"/>`,
    boxer: `<path d="M112 104 L288 104 L296 266 L206 266 L200 198 L194 266 L104 266 Z" fill="#ffffff" stroke="${accentHex}" stroke-width="5" stroke-linejoin="round"/>
            <rect x="112" y="102" width="176" height="22" rx="4" fill="${accentHex}" opacity="0.88"/>
            <g opacity="0.22" fill="${accentHex}"><rect x="130" y="138" width="16" height="114"/><rect x="166" y="138" width="16" height="114"/><rect x="218" y="138" width="16" height="114"/><rect x="254" y="138" width="16" height="114"/></g>`,
    socks: `<g transform="translate(-26,0)"><path d="M150 84 L204 84 L204 218 L242 250 C252 258 248 278 232 280 L166 266 C154 264 150 252 150 238 Z" fill="#ffffff" stroke="${accentHex}" stroke-width="5" stroke-linejoin="round"/>
            <rect x="150" y="96" width="54" height="10" fill="${accentHex}"/>
            <rect x="150" y="114" width="54" height="6" fill="${accentHex}" opacity="0.5"/></g>
            <g transform="translate(36,12)"><path d="M150 84 L204 84 L204 218 L242 250 C252 258 248 278 232 280 L166 266 C154 264 150 252 150 238 Z" fill="${accentHex}" fill-opacity="0.14" stroke="${accentHex}" stroke-width="5" stroke-linejoin="round"/>
            <rect x="150" y="96" width="54" height="10" fill="${accentHex}"/></g>`,
    tshirt: `<path d="M148 80 L100 104 L74 162 L116 180 L128 150 L128 286 L272 286 L272 150 L284 180 L326 162 L300 104 L252 80 C236 102 164 102 148 80 Z" fill="#ffffff" stroke="${accentHex}" stroke-width="5" stroke-linejoin="round"/>
             <path d="M156 83 C172 110 228 110 244 83" fill="none" stroke="${accentHex}" stroke-width="4" opacity="0.5"/>
             <rect x="172" y="146" width="56" height="4" rx="2" fill="${accentHex}" opacity="0.25"/>`,
    track: `<path d="M138 78 L262 78 L274 294 L218 294 L200 158 L182 294 L126 294 Z" fill="#ffffff" stroke="${accentHex}" stroke-width="5" stroke-linejoin="round"/>
            <rect x="138" y="76" width="124" height="18" rx="4" fill="${accentHex}"/>
            <path d="M194 94 C188 112 184 126 186 132 M206 94 C212 112 216 126 214 132" stroke="#fff" stroke-width="3" fill="none"/>
            <line x1="142" y1="98" x2="132" y2="288" stroke="${accentHex}" stroke-width="5" opacity="0.55"/>
            <line x1="258" y1="98" x2="268" y2="288" stroke="${accentHex}" stroke-width="5" opacity="0.55"/>`,
    thermal: `<path d="M148 76 L92 98 L68 232 L106 238 L128 148 L128 290 L272 290 L272 148 L294 238 L332 232 L308 98 L252 76 C236 98 164 98 148 76 Z" fill="#ffffff" stroke="${accentHex}" stroke-width="5" stroke-linejoin="round"/>
              <g opacity="0.16" stroke="${accentHex}" stroke-width="2">
                <line x1="146" y1="110" x2="146" y2="286"/><line x1="168" y1="110" x2="168" y2="286"/>
                <line x1="190" y1="110" x2="190" y2="286"/><line x1="212" y1="110" x2="212" y2="286"/>
                <line x1="234" y1="110" x2="234" y2="286"/><line x1="256" y1="110" x2="256" y2="286"/>
              </g>`,
    camisole: `<line x1="158" y1="74" x2="152" y2="128" stroke="${accentHex}" stroke-width="6" stroke-linecap="round"/>
               <line x1="242" y1="74" x2="248" y2="128" stroke="${accentHex}" stroke-width="6" stroke-linecap="round"/>
               <path d="M138 128 C160 144 240 144 262 128 L272 288 L128 288 Z" fill="#ffffff" stroke="${accentHex}" stroke-width="5" stroke-linejoin="round"/>
               <path d="M138 128 C160 156 240 156 262 128" fill="none" stroke="${accentHex}" stroke-width="3" opacity="0.35"/>`,
    legging: `<path d="M148 78 L252 78 L260 294 L218 294 L200 156 L182 294 L140 294 Z" fill="#ffffff" stroke="${accentHex}" stroke-width="5" stroke-linejoin="round"/>
              <rect x="148" y="76" width="104" height="16" rx="4" fill="${accentHex}"/>
              <path d="M148 264 L182 264 M218 264 L252 264" stroke="${accentHex}" stroke-width="2" opacity="0.4"/>`,
    kids: `<path d="M162 84 L126 102 L112 142 L140 152 L146 132 L146 198 L254 198 L254 132 L260 152 L288 142 L274 102 L238 84 C224 102 176 102 162 84 Z" fill="#ffffff" stroke="${accentHex}" stroke-width="5" stroke-linejoin="round"/>
           <path d="M148 212 L252 212 L258 288 L210 288 L200 248 L190 288 L142 288 Z" fill="${accentHex}" fill-opacity="0.16" stroke="${accentHex}" stroke-width="5" stroke-linejoin="round"/>`,
    handkerchief: `<rect x="118" y="96" width="164" height="164" rx="8" fill="${accentHex}" fill-opacity="0.12" stroke="${accentHex}" stroke-width="4" transform="rotate(-7 200 178)"/>
                   <rect x="118" y="96" width="164" height="164" rx="8" fill="#ffffff" stroke="${accentHex}" stroke-width="5" transform="rotate(4 200 178)"/>
                   <rect x="132" y="110" width="136" height="136" rx="4" fill="none" stroke="${accentHex}" stroke-width="2" stroke-dasharray="6 4" opacity="0.45" transform="rotate(4 200 178)"/>`,
  };

  const badgeSvg = badge
    ? `<rect x="22" y="22" width="${Math.max(84, badge.length * 8 + 20)}" height="28" rx="14" fill="${accentHex}"/>
       <text x="${22 + Math.max(84, badge.length * 8 + 20) / 2}" y="40" font-family="sans-serif" font-size="11" font-weight="700" fill="#ffffff" text-anchor="middle">${badge}</text>`
    : '';

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 360" width="400" height="360">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bgHex}"/>
          <stop offset="100%" stop-color="#ffffff"/>
        </linearGradient>
      </defs>
      <rect width="400" height="360" fill="url(#g)"/>
      <circle cx="340" cy="60" r="80" fill="${accentHex}" opacity="0.06"/>
      <circle cx="60" cy="300" r="95" fill="${accentHex}" opacity="0.05"/>
      ${shapes[kind]}
      ${badgeSvg}
      <text x="200" y="332" font-family="sans-serif" font-size="13" font-weight="700" fill="${accentHex}" opacity="0.82" text-anchor="middle" letter-spacing="1.2">${label.toUpperCase()}</text>
    </svg>
  `;
  return svgToDataUri(svg);
}
