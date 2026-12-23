import { Prisma } from "@prisma/client";

// Prisma stores DateTime as UTC timestamp without time zone. Raw Date parameters
// and the database clock are timestamptz. Convert the instant, leaving indexed
// queue columns untouched and independent of the connection's TimeZone.
export function jobTimeUtc(instant: Date) {
  return Prisma.sql`(${instant}::timestamptz AT TIME ZONE 'UTC')`;
}

// Lease checks must see the wall clock even after waiting for a row lock.
export const jobClockUtc = Prisma.sql`(clock_timestamp() AT TIME ZONE 'UTC')`;
