import React from "react";

export default function RegularLandscape() {
  return (
    <svg
      className="regular-landscape"
      viewBox="0 0 800 160"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#bce6df" />
          <stop offset=".75" stopColor="#fff2cb" />
        </linearGradient>
        <path
          id="pine"
          d="M0 0 -4 12 -2 11 -7 20 -4 19 -10 30 10 30 4 19 7 20 2 11 4 12Z"
        />
      </defs>
      <rect width="800" height="160" fill="url(#sky)" />
      <circle cx="531" cy="70" r="38" fill="#fff9d9" />
      <path
        fill="#9acdc1"
        d="M0 110 240 79 316 92 420 51 475 84 530 99 610 68 636 72 712 28 800 67V160H0Z"
      />
      <path
        fill="#66afa2"
        d="M0 130 291 53 359 85 385 83 525 129 611 90 651 86 800 32V160H0Z"
      />
      <path
        fill="#358b80"
        d="M0 145 306 92 400 111 489 136 612 116 702 79 800 65V160H0Z"
      />
      <path
        fill="#19695f"
        d="M0 160 290 115Q400 110 545 160Z M470 160Q650 144 800 80V160Z"
      />
      <g fill="#104e49">
        {Array.from({ length: 110 }, (_, i) => {
          const x = 550 + i * 2.4;
          const height = (0.3 + Math.sin(i * 42) ** 4) * ((x - 550) / 115);
          return (
            <use
              key={i}
              href="#pine"
              transform={`translate(${x} ${171 - (x - 550) ** 2 / 1200 - height * 29}) scale(${height})`}
            />
          );
        })}
      </g>
      <path
        d="M406 29q6 -1 9 4 3 -6 10 -7 M437 43q4 -1 6 2 3 -4 7 -4 M459 22q5 0 7 3 2 -4 6 -4"
        stroke="#33615b"
        strokeWidth="2"
        fill="none"
      />
    </svg>
  );
}
