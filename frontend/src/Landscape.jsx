import React from "react";

function Pines({ count, base, size, color }) {
  return (
    <g fill={color}>
      {Array.from({ length: count }, (_, i) => {
        const x = i * 1200 / count;
        const y = base + 14 * Math.sin(x / 72);
        const scale = size * (0.55 + 0.55 * Math.sin(i * 31) ** 2);
        return <use key={i} href="#fir" transform={`translate(${x} ${y}) scale(${scale})`} />;
      })}
    </g>
  );
}

export default function Landscape() {
  return (
    <svg className="landscape" viewBox="0 0 1200 120" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="var(--sky)" />
          <stop offset=".72" stopColor="var(--horizon)" />
        </linearGradient>
        <radialGradient id="halo">
          <stop stopColor="#fff7ce" stopOpacity=".85" />
          <stop offset="1" stopColor="#ffecb8" stopOpacity="0" />
        </radialGradient>
        <pattern id="flurries" width="127" height="83" patternUnits="userSpaceOnUse" fill="white">
          <circle cx="14" cy="31" r="1.1" /><circle cx="43" cy="7" r=".8" />
          <circle cx="65" cy="63" r="1.5" /><circle cx="93" cy="21" r="1.3" />
          <circle cx="116" cy="53" r=".9" /><circle cx="31" cy="75" r=".7" />
          <path d="M75 32l.8 3.2L79 36l-3.2.8L75 40l-.8-3.2L71 36l3.2-.8Z" />
        </pattern>
        <g id="fir">
          <path d="M-1 0v-7l-12 2 8-13-5 2 7-13-4 2 7-19 7 19-4-2 7 13-5-2 8 13-12-2v7Z" />
          <path fill="var(--snow)" d="M0-47l-6 16 6-4 5 3ZM-4-27l-5 9 8-5 8 3-4-6-4-2ZM-6-15l-6 9 11-6 10 3-5-6-5-2Z" />
        </g>
      </defs>
      <rect width="1200" height="120" fill="url(#sky)" />
      <circle cx="539" cy="33" r="51" fill="url(#halo)" />
      <circle cx="539" cy="33" r="15" fill="#fffbe2" />
      <path fill="var(--ridge)" d="M0 70L310 27 366 56 443 14 535 70 619 35 659 56 760 6 950 63 1200 22V120H0Z" />
      <path fill="var(--snow)" d="M366 56L443 14 496 46 459 32 467 43 438 25 407 47 414 36ZM553 63L619 35 659 56 618 44 600 56 602 48ZM663 54L760 6 816 35 761 18 743 31 746 22Z" />
      <Pines count={147} base={82} size={0.5} color="var(--distant)" />
      <path fill="var(--snow)" d="M0 80Q330 126 508 88T863 85T1200 70V120H0Z" />
      <Pines count={74} base={109} size={1.05} color="var(--woods)" />
      <path fill="var(--snow)" d="M0 116Q345 135 529 97T851 106T1200 95V120H0Z" />
      <g transform="translate(568 53)">
        <path d="M37 8V-2h6v11M0 18L17 1h25l14 17v17H0Z" fill="#623f37" />
        <path d="M2 17L17 2l16 15v18H2Z" fill="#97553c" />
        <path d="M-4 19L16-2h27l17 21H33L17 4 2 19Z" fill="#21384a" />
        <path d="M-5 17L15-5h29l17 21H34L16 0 0 17Z" fill="#f4fbff" />
        <path d="M8 20h7v9H8zm12 0h7v9h-7zm18 1h5v7h-5zm9 0h5v7h-5z" fill="#ffcf72" />
        <circle cx="18" cy="24" r="22" fill="url(#halo)" opacity=".46" />
        <path d="M40-7q-7-6 3-10t-2-10" stroke="#fff" strokeWidth="3" opacity=".48" fill="none" strokeLinecap="round" />
      </g>
      <g fill="var(--woods)">
        {[350, 389, 416, 483, 510, 655, 680, 717, 833, 923].map((x,i) =>
          <use key={x} href="#fir" transform={`translate(${x} 132) scale(${1.2 + (i % 3) * .46})`} />)}
      </g>
      <rect width="1200" height="120" fill="url(#flurries)" opacity=".78" />
    </svg>
  );
}
