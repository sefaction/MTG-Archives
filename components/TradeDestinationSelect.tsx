import React from "react";
import { cn, filterSelectClass } from "./filterStyles";

/**
 * Where incoming loose cards go. With `optional`, the default is the member's
 * Trade received location, to put away later (#1401).
 */
export function TradeDestinationSelect({
  incomingLineCount,
  locations,
  optional = false,
}: {
  incomingLineCount: number;
  locations: { id: string; path: string }[];
  optional?: boolean;
}) {
  return (
    <label className="min-w-0 w-full text-sm text-zinc-300 sm:min-w-64 sm:w-auto">
      Move {incomingLineCount} incoming card{" "}
      {incomingLineCount === 1 ? "line" : "lines"} to
      <select
        name="destinationLocationId"
        required={!optional}
        defaultValue=""
        className={cn(filterSelectClass, "mt-1 w-full")}
      >
        {optional ? (
          <option value="">Trade received (put away later)</option>
        ) : (
          <option value="" disabled>
            Choose a destination location
          </option>
        )}
        {locations.map((location) => (
          <option key={location.id} value={location.id}>
            {location.path}
          </option>
        ))}
      </select>
    </label>
  );
}
