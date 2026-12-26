import React from "react";
import Landscape from "./Landscape";
import RegularLandscape from "./RegularLandscape";
import { PeriodPreview } from "./Overview";

export default function AreaBanner({ area, today, winter }) {
  const Icon = area.icon;
  return <div className="hero task-hero home-banner area-banner" style={{ "--accent": area.color }}>
    {winter ? <Landscape /> : <RegularLandscape />}
    <div className="area-banner-copy">
      <h1><Icon />{area.name}</h1>
    </div>
    <PeriodPreview today={today} winter={winter} />
  </div>;
}
