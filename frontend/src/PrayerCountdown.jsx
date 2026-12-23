import React, { useEffect, useState } from "react";
import { shift } from "./dates";
import { cachedPrayerSchedule, dateInZone, prayerNames } from "./prayerSchedule";

export default function PrayerCountdown({ place, schedule }) {
  const [now, setNow] = useState(Date.now);
  const [days, setDays] = useState({});
  const day = dateInZone(now, schedule.timezone);
  const current = day === schedule.day ? schedule : days[day];
  const nextPrayer = current?.instants?.findIndex(time => Date.parse(time) > now) ?? -1;
  const neededDay = !current ? day : !current.failed && nextPrayer === -1 ? shift(day, 1) : null;
  const upcoming = neededDay ? days[neededDay] : current;
  const prayerIndex = neededDay ? 0 : nextPrayer;
  const target = upcoming?.instants?.[prayerIndex];

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!neededDay) return;
    let ignore = false;
    cachedPrayerSchedule(place, neededDay).then(result => {
      if (!ignore) setDays(old => ({ ...old, [neededDay]: result }));
    }).catch(() => {
      if (!ignore) setDays(old => ({ ...old, [neededDay]: { failed: true } }));
    });
    return () => { ignore = true; };
  }, [neededDay, place]);

  if (!target) return <p className="prayer-countdown">{upcoming?.failed || current?.failed
    ? "Next prayer time unavailable." : "Loading next prayer time…"}</p>;

  const remaining = Math.max(0, Math.ceil((Date.parse(target) - now) / 1000));
  const clock = [Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60]
    .map(value => String(value).padStart(2, "0")).join(":");
  return <p className="prayer-countdown">
    <span role="timer">{clock}</span> until <strong>{prayerNames[prayerIndex]}</strong>
  </p>;
}
