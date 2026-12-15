import React from "react";
import rivet from "./assets/rivet.svg";

export function Rivet() {
  return <img className="area-mark" src={rivet} alt="" />;
}

export function SSRL() {
  return (
    <svg className="ssrl-mark" viewBox="0 0 216 36" fill="none" stroke="currentColor"
      strokeWidth="4" strokeLinecap="round" aria-hidden="true">
      <path d="M47 4H11a7 7 0 0 0 0 14h32a7 7 0 0 1 0 14H4m96-28H64a7 7 0 0 0 0 14h32a7 7 0 0 1 0 14H57"/>
      <path d="M111 4h39a7 7 0 0 1 0 14h-15q-18 0-28 12m12-6q22-11 38 8M165 4v22q0 6 6 6h42"/>
      <circle cx="116" cy="17" r="2.3" fill="currentColor" stroke="none"/>
    </svg>
  );
}

export function Mosque() {
  return (
    <svg className="area-mark" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
      <path d="M17 1a4 4 0 1 0 3.5 4A3.3 3.3 0 0 1 17 1ZM16 8C13 11 4 13 7 21H5v2H3a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h26a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2h-2v-2h-2c3-8-6-10-9-13Z"/>
    </svg>
  );
}
