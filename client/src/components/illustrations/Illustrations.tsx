/** Landscape with a winding road, shown behind the hero search bar. */
export function HeroLandscape() {
  return (
    <svg className="hero__art" viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle cx="1210" cy="132" r="40" fill="#FFD66B" />
      <circle cx="1210" cy="132" r="54" fill="#FFD66B" opacity=".25" />
      <g fill="#fff" opacity=".9">
        <ellipse cx="250" cy="134" rx="58" ry="16" />
        <ellipse cx="290" cy="122" rx="38" ry="18" />
        <ellipse cx="960" cy="118" rx="48" ry="13" />
        <ellipse cx="992" cy="108" rx="30" ry="15" />
      </g>
      <path d="M0 210c160-60 300-80 460-40s300 30 440-20 330-70 540 10v160H0z" fill="#BFE6F5" />
      <path d="M0 250c200-40 360-50 520-10s340 20 520-20 280-30 400 0v100H0z" fill="#86D0EC" />
      <path d="M0 278c240-24 520-30 760-8s460 10 680-6v56H0z" fill="#3FB1DD" />
      <path
        d="M540 320c40-34 120-56 230-66 90-8 150-16 200-30"
        fill="none"
        stroke="#054752"
        strokeWidth="34"
        strokeLinecap="round"
      />
      <path
        d="M540 320c40-34 120-56 230-66 90-8 150-16 200-30"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeDasharray="16 14"
        strokeLinecap="round"
      />
      <g transform="translate(700 214)">
        <rect x="0" y="18" width="92" height="26" rx="10" fill="#fff" />
        <path d="M18 18l12-16h34l14 16z" fill="#fff" />
        <path d="M26 17l8-11h12v11zm24 0V6h12l10 11z" fill="#9BDCF2" />
        <circle cx="22" cy="44" r="9" fill="#054752" />
        <circle cx="72" cy="44" r="9" fill="#054752" />
        <circle cx="22" cy="44" r="3.5" fill="#fff" />
        <circle cx="72" cy="44" r="3.5" fill="#fff" />
        <rect x="84" y="24" width="8" height="5" rx="2" fill="#FFD66B" />
      </g>
      <g fill="#0B7A6C">
        <circle cx="140" cy="236" r="18" />
        <circle cx="172" cy="244" r="13" />
        <circle cx="1270" cy="232" r="20" />
        <circle cx="1302" cy="242" r="14" />
      </g>
      <g fill="#054752">
        <rect x="138" y="250" width="4" height="16" />
        <rect x="171" y="254" width="3" height="12" />
        <rect x="1268" y="248" width="4" height="18" />
        <rect x="1301" y="252" width="3" height="14" />
      </g>
    </svg>
  );
}

/** Car with passengers and a coin, for the "publish a ride" promotion. */
export function DriverIllustration() {
  return (
    <svg className="promo__art" viewBox="0 0 480 360" aria-hidden="true">
      <ellipse cx="240" cy="200" rx="220" ry="150" fill="#DFF4FC" />
      <ellipse cx="240" cy="300" rx="170" ry="16" fill="#054752" opacity=".12" />
      <g transform="translate(80 150)">
        <path d="M30 70V58c0-10 6-18 16-20l52-10 44-30c6-4 13-6 20-6h70c10 0 19 4 26 11l36 35 30 6c12 2 20 12 20 24v12z" fill="#00AFF5" />
        <path d="M104 30l46-28h50v36H104z" fill="#E8F8FE" />
        <path d="M214 2h18c7 0 14 3 19 8l28 28h-65z" fill="#E8F8FE" />
        <circle cx="160" cy="24" r="10" fill="#FFB98A" />
        <path d="M148 38c0-8 6-12 12-12s12 4 12 12z" fill="#054752" />
        <circle cx="236" cy="24" r="10" fill="#8B5E3C" />
        <path d="M224 38c0-8 6-12 12-12s12 4 12 12z" fill="#F53F5B" />
        <circle cx="122" cy="26" r="9" fill="#F2C9A0" />
        <path d="M111 38c0-7 5-11 11-11s11 4 11 11z" fill="#0B7A6C" />
        <rect x="30" y="66" width="294" height="16" rx="8" fill="#0091CC" />
        <circle cx="96" cy="86" r="26" fill="#054752" />
        <circle cx="96" cy="86" r="10" fill="#fff" />
        <circle cx="262" cy="86" r="26" fill="#054752" />
        <circle cx="262" cy="86" r="10" fill="#fff" />
        <rect x="300" y="52" width="18" height="9" rx="4" fill="#FFD66B" />
      </g>
      <g transform="translate(330 46)">
        <circle cx="44" cy="44" r="44" fill="#FFD66B" />
        <circle cx="44" cy="44" r="34" fill="none" stroke="#F5B400" strokeWidth="4" />
        <text x="44" y="60" textAnchor="middle" fontSize="44" fontWeight="800" fill="#B37A00" fontFamily="inherit">
          ₹
        </text>
      </g>
      <g fill="none" stroke="#00AFF5" strokeWidth="4" strokeLinecap="round">
        <path d="M60 110c20-30 50-50 90-58" strokeDasharray="2 12" />
      </g>
    </svg>
  );
}

/** Map pin on a dotted route, for empty states. */
export function EmptyRouteIllustration() {
  return (
    <svg className="empty-art" viewBox="0 0 240 160" aria-hidden="true">
      <ellipse cx="120" cy="96" rx="110" ry="58" fill="#DFF4FC" />
      <path d="M36 128c40-30 70 6 104-20s40-56 66-60" fill="none" stroke="#054752" strokeWidth="4" strokeDasharray="2 10" strokeLinecap="round" />
      <circle cx="36" cy="128" r="9" fill="#fff" stroke="#054752" strokeWidth="4" />
      <path d="M206 18c-14 0-24 10-24 23 0 17 24 37 24 37s24-20 24-37c0-13-10-23-24-23z" fill="#00AFF5" />
      <circle cx="206" cy="41" r="8" fill="#fff" />
    </svg>
  );
}
