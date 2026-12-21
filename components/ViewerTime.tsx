"use client";

import React, { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const browserReady = () => true;
const serverReady = () => false;
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Props = {
  value: string | Date;
  format?: "date" | "time" | "datetime";
  className?: string;
};

export function ViewerTime({ value, format = "datetime", className }: Props) {
  const local = useSyncExternalStore(subscribe, browserReady, serverReady);
  // A calendar day has no time zone. Converting one can move it to the previous day.
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return <time className={className} dateTime={value}>{value}</time>;
  }
  const date = typeof value === "string" ? new Date(value) : value;
  if (!Number.isFinite(date.getTime())) return <>{String(value)}</>;
  const iso = date.toISOString();
  let label: string;
  if (local) {
    if (format === "date") label = date.toLocaleDateString();
    else if (format === "time") label = date.toLocaleTimeString();
    else label = date.toLocaleString();
  } else {
    // The first browser render must match server HTML even when the two
    // environments use different locales or time zones.
    const day = `${months[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
    const time = iso.split("T")[1].slice(0, 8);
    label = (format === "date" ? day : format === "time" ? time : `${day} ${time}`) + " UTC";
  }
  return <time className={className} dateTime={iso}>{label}</time>;
}
