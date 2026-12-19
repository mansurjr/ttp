// The landing page uses the same building as the footer, without the trees and hills.
export function CampusSkyline({ hero = false }: { hero?: boolean }) {
  const id = hero ? "campus-hero" : "campus-footer";
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={hero ? "lp-campus" : "campus-skyline"}
      viewBox="0 0 1366 290"
      preserveAspectRatio={hero ? "xMidYMax meet" : "xMidYMax slice"}
      fill="none"
      strokeLinejoin="round"
    >
      <defs>
        <g id={`${id}-windows`}>
          <path d="M0 0v-19a9 9 0 0 1 18 0V0zM9-27V0M0-18h18M0-9h18M-2 1h22" />
        </g>
        <g id={`${id}-wing`}>
          <path d="M95 0h650v-97H95m0 6h650m-650 42h650M95-45h650M95-103h650v6H95zM95-103l13-21h600l37 21M95-12h650" />
          {Array.from({ length: 20 }, (_, i) => (
            <g key={i} transform={`translate(${105 + i * 32} 0)`}>
              <use href={`#${id}-windows`} y="-56" />
              <use href={`#${id}-windows`} y="-12" />
            </g>
          ))}
          <path d="M235-123v-23h15v23m-18-23h21v-5h-21zM344-123v-23h15v23m-18-23h21v-5h-21z" />
        </g>
        <path id={`${id}-column`} d="M0 0h18v4H0zM2 4h14v4H2zM4 8l-1 58h12L14 8ZM1 66h16v4H1zM6 10v53m5-53v53" />
      </defs>
      {!hero && (
        <>
          <path fill="var(--page)" d="M0 76L86 120 168 82 375 191 465 131 542 196 775 161 892 81 930 111 1001 39 1120 136 1214 85 1298 166 1366 136V290H0Z" />
          <path fill="var(--landing-blob)" d="M0 133L147 158 237 129 307 177 377 140 519 209 777 201 991 96 1048 152 1111 140 1202 194 1366 79V290H0Z" />
        </>
      )}
      <g transform="translate(683 282) scale(1 .9)" stroke="currentColor" strokeWidth="1.45" opacity=".65">
        <use href={`#${id}-wing`} />
        <use href={`#${id}-wing`} transform="scale(-1 1)" />
        <path d="M-100 0h200v-6h-200zM-95-6h190v-6H-95zM-90-12H90v-6H-90zM-95-88H95v-9H-95zM-100-97H100v-6H-100z" />
        {Array.from({ length: 8 }, (_, i) => (
          <use href={`#${id}-column`} x={-93 + 24 * i} y="-88" key={i} />
        ))}
        <path d="M-102-103 0-142 102-103ZM-78-108 0-136 78-108Z" fill="var(--card)" />
        <circle cy="-121" r="8" />
        <path d="M0-127v6l4 2M-56-125v-43H56v43M-61-168H61v-7H-61z" />
        <path d="M-58-175c1-34 23-56 47-66h22c24 10 46 32 47 66M-62-180H62m-57 0q1-42 5-60m14 60q-2-39-14-60m33 60q-4-40-32-60m-16 60q-1-42-5-60m-14 60q2-39 14-60m-33 60q4-40 32-60" />
        <path d="M-13-241h26v-5h-26zM-9-246v-16H9v16M-12-262h24L0-275zM-4-246v-16m8 16v-16M0-274v-14" />
        {Array.from({ length: 7 }, (_, i) => (
          <path key={i} d={`M${i * 15 - 50}-146v-10a5 5 0 0 1 10 0v10z`} />
        ))}
        <path d="M-683 0H683M-683 6H683" />
      </g>
      {!hero && (
        <g stroke="currentColor" fill="var(--page)" strokeWidth="2">
          {[24, 104, 313, 402, 979, 1030, 1238, 1334].map((x, i) => (
            <g key={x} transform={`translate(${x} 283) scale(${i % 3 === 0 ? 1.06 : 0.75})`}>
              <path d="M0-35Q-32-40-22-97Q-3-197 22-98Q35-39 0-35Z" />
              <path d="M0 0V-105M0-55l13-19M0-70l-13-21" />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
