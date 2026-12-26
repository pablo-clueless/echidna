import type { FirmwareTarget, Peripheral } from "./model";

/** The hour and minute of a time in minutes after midnight, as code passes them: `7, 0`. */
const args = (minutes: number) => `${Math.floor(minutes / 60)}, ${minutes % 60}`;

/** A time in minutes after midnight on the 24-hour clock, such as `07:00`. */
export const clockTime = (minutes: number) =>
  [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, "0")).join(":");

/** When a peripheral's alarm goes off, or `undefined` when it has none. */
export const alarmTime = (p: Peripheral): number | undefined =>
  p.type === "tone" || p.type === "output" ? p.alarm : undefined;

/** Whether anything in a program waits for an alarm. */
export const hasAlarm = (t: FirmwareTarget): boolean =>
  t.peripherals.some((p) => alarmTime(p) !== undefined);

/**
 * The call that asks whether a peripheral's alarm is ringing.
 * @param p - The peripheral.
 * @param name - The function's name in the program's language.
 * @returns The call, such as `alarm_now(7, 0)`, or `undefined` when it has no alarm.
 */
export const alarmCall = (p: Peripheral, name = "alarm_now"): string | undefined => {
  const minutes = alarmTime(p);
  return minutes === undefined ? undefined : `${name}(${args(minutes)})`;
};

const ABOUT = "Whether the local time is in the minute an alarm is set for.";

/** The function `alarmCall` calls, in each language. Only a Raspberry Pi gets one, as only it knows the time. */
export const ALARM_FUNCTIONS = {
  c: [
    `/* ${ABOUT} */`,
    "static bool alarm_now(int hour, int minute)",
    "{",
    "    const time_t t = time(NULL);",
    "    const struct tm *now = localtime(&t);",
    "    return now->tm_hour == hour && now->tm_min == minute;",
    "}",
  ],
  cpp: [
    `// ${ABOUT}`,
    "bool alarm_now(int hour, int minute) {",
    "    const std::time_t t = std::time(nullptr);",
    "    const std::tm *now = std::localtime(&t);",
    "    return now->tm_hour == hour && now->tm_min == minute;",
    "}",
  ],
  go: [
    "// alarmNow reports whether the local time is in the minute an alarm is set for.",
    "func alarmNow(hour, minute int) bool {",
    "\tnow := time.Now()",
    "\treturn now.Hour() == hour && now.Minute() == minute",
    "}",
  ],
  rust: [
    `/// ${ABOUT}`,
    "fn alarm_now(hour: u32, minute: u32) -> bool {",
    "    let now = chrono::Local::now();",
    "    now.hour() == hour && now.minute() == minute",
    "}",
  ],
  java: [
    `/** ${ABOUT} */`,
    "static boolean alarmNow(int hour, int minute) {",
    "    LocalTime now = LocalTime.now();",
    "    return now.getHour() == hour && now.getMinute() == minute;",
    "}",
  ],
} as const;
