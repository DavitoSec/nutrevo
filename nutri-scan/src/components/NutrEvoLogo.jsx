/**
 * Isotipo vectorial original de Nutrevo (N geométrica + brote evolutivo).
 * Mantiene la paleta esmeralda/menta de la aplicación (#10b981 / #059669 / #047857).
 */
function NutrEvoLogo({ className = 'h-11 w-11', soloSimbolo = false }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className={className}
      role="img"
      aria-label="Logo de Nutrevo"
    >
      <defs>
        <linearGradient id="nutrevo-logo-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="55%" stopColor="#059669" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <linearGradient id="nutrevo-logo-leaf" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="100%" stopColor="#ecfdf5" />
        </linearGradient>
      </defs>

      {!soloSimbolo ? (
        <>
          <rect width="512" height="512" rx="118" fill="url(#nutrevo-logo-bg)" />
          <circle cx="350" cy="150" r="120" fill="#34d399" opacity="0.14" />
        </>
      ) : null}

      <path
        d="M124 358 V176 C124 157 139 142 158 142 C170 142 181 148 187 158 L272 288 V238 C272 221 286 207 303 207 C320 207 334 221 334 238 V358 C334 377 319 392 300 392 C288 392 277 386 271 376 L186 246 V358 C186 375 172 389 155 389 C138 389 124 375 124 358 Z"
        fill="#ffffff"
      />

      <path
        d="M276 196 C272 140 318 98 394 102 C398 176 356 220 298 214 C284 212 277 205 276 196 Z"
        fill="url(#nutrevo-logo-leaf)"
      />

      <path
        d="M300 192 C324 168 350 146 374 126"
        fill="none"
        stroke="#059669"
        strokeWidth="14"
        strokeLinecap="round"
      />

      <circle cx="404" cy="96" r="13" fill="#d1fae5" />
    </svg>
  );
}

export default NutrEvoLogo;
