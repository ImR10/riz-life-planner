import React from "react";
import { CalendarDays, LayoutDashboard } from "lucide-react";
import Home from "./Home";
import Calendar from "./Calendar";

export const homeViews = {
  home: { name: "Dashboard", icon: LayoutDashboard, View: Home },
  "home/calendar": { name: "Calendar", icon: CalendarDays, View: Calendar },
};

export default function HomeViews({ current }) {
  return (
    <nav className="home-views" aria-label="Home views">
      {Object.entries(homeViews).map(([path, { name, icon: Icon }]) => (
        <a key={path} href={"#" + path} aria-current={current === path ? "page" : undefined}>
          <Icon aria-hidden="true" />{name}
        </a>
      ))}
    </nav>
  );
}
