import type { BoardFamily, FirmwareTarget, Peripheral, Pin } from "./model";
import { alarmCall, hasAlarm } from "./alarm";

/** The segments each numeral lights on a 7-segment digit: a in bit 0 to g in bit 6. */
export const SEGMENT_DIGITS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f] as const;

/** The numerals as 3 × 5 dots for the 8 × 8 matrix, which has room for two: a row per number, left dot in bit 2. */
export const MATRIX_DIGITS: readonly (readonly number[])[] = [
  [7, 5, 5, 5, 7],
  [2, 6, 2, 2, 7],
  [7, 1, 7, 4, 7],
  [7, 1, 7, 1, 7],
  [5, 5, 7, 1, 1],
  [7, 4, 7, 1, 7],
  [7, 4, 7, 5, 7],
  [7, 1, 1, 1, 1],
  [7, 5, 7, 5, 7],
  [7, 5, 7, 1, 7],
];

/** The passive buzzer's beep, once each time round the program's loop. */
export const BEEP = { hertz: 2000, milliseconds: 200 } as const;

/** Global brightness the APA102 is driven at, out of 31: low enough not to dazzle or overheat. */
const APA102_BRIGHTNESS = 8;

/** Parts the program drives by toggling pins itself, with no library. */
type Driven = Extract<Peripheral, { type: "tm1637" | "max7219" | "apa102" | "tone" }>;

/** Whether a peripheral is one the program drives by toggling pins itself. */
export const isDriven = (p: Peripheral): p is Driven =>
  p.type === "tm1637" || p.type === "max7219" || p.type === "apa102" || p.type === "tone";

/**
 * The output pins a driven part uses, in the order its driver takes them.
 * @param p - The part.
 * @returns Each pin with the name of its signal, such as `CLK`.
 */
export const drivenPins = (p: Driven): { signal: string; pin: Pin }[] => {
  switch (p.type) {
    case "tm1637":
      return [
        { signal: "CLK", pin: p.clk },
        { signal: "DIO", pin: p.dio },
      ];
    case "max7219":
      return [
        { signal: "DIN", pin: p.din },
        { signal: "CS", pin: p.cs },
        { signal: "CLK", pin: p.clk },
      ];
    case "apa102":
      return [
        { signal: "DI", pin: p.data },
        { signal: "CI", pin: p.clock },
      ];
    case "tone":
      return [{ signal: "IO", pin: p.pin }];
  }
};

/** Which drivers and clock values a program needs. */
const needs = (t: FirmwareTarget) => {
  const has = (type: Driven["type"]) => t.peripherals.some((p) => p.type === type);
  return {
    tm1637: has("tm1637"),
    max7219: has("max7219"),
    apa102: has("apa102"),
    tone: has("tone"),
    digits: has("tm1637") || has("max7219"),
    second: has("max7219") || has("apa102"),
    any: t.peripherals.some(isDriven),
    clock: has("tm1637") || has("max7219") || has("apa102"),
  };
};

const byte = (n: number) => `0x${n.toString(16).toUpperCase().padStart(2, "0")}`;
const segments = SEGMENT_DIGITS.map(byte).join(", ");
const matrix = (open: string, close: string) =>
  MATRIX_DIGITS.map((rows) => `${open}${rows.join(", ")}${close}`).join(", ");
/** Half a period of the beep, in microseconds, and how many whole periods it lasts. */
const HALF_PERIOD = Math.round(1e6 / BEEP.hertz / 2);
const CYCLES = Math.round((BEEP.hertz * BEEP.milliseconds) / 1000);

/** What the clock in these programs shows: a Raspberry Pi knows the time, a bare microcontroller doesn't. */
const clockComment = (family: BoardFamily) =>
  family === "raspberryPi"
    ? "The local time: hours, minutes and seconds."
    : "Minutes and seconds since the board started, as it has no clock of its own to set.";

const comment = (text: string, block: boolean) => (block ? `/* ${text} */` : `// ${text}`);

/**
 * The drivers in C, which are also valid C++, so the Arduino sketch and the Raspberry Pi's C++ program share them.
 * @param t - The board and what is connected to it.
 * @param io - The board's own `pin_write`, `wait_us` and `clock_now` bodies.
 * @param block - Whether comments are block comments, as in C.
 * @returns Lines, empty when nothing needs a driver.
 */
export const cDrivers = (
  t: FirmwareTarget,
  io: { write: string; wait: string[]; clock: string[] },
  block: boolean,
): string[] => {
  const n = needs(t);
  if (!n.any) return [];
  return [
    `static void pin_write(int pin, bool high) { ${io.write} }`,
    "",
    "static void wait_us(unsigned us)",
    "{",
    ...io.wait.map((l) => `    ${l}`),
    "}",
    ...(n.clock
      ? [
          "",
          comment(clockComment(t.family), block),
          "static void clock_now(int *left, int *right, int *second)",
          "{",
          ...io.clock.map((l) => `    ${l}`),
          "}",
        ]
      : []),
    ...(n.tm1637
      ? [
          "",
          comment("The segments of 0 to 9: a in bit 0 to g in bit 6.", block),
          `static const uint8_t SEGMENTS[10] = { ${segments} };`,
          "",
          comment(
            "Sends bytes to a TM1637, lowest bit first, between its start and stop conditions.",
            block,
          ),
          "static void tm1637_send(int clk, int dio, const uint8_t *bytes, int count)",
          "{",
          "    pin_write(clk, true);",
          "    pin_write(dio, true);",
          "    wait_us(5);",
          "    pin_write(dio, false);",
          "    wait_us(5);",
          "    for (int i = 0; i < count; i++) {",
          `        ${comment("Eight data bits, then a ninth clock while the chip holds DIO low to acknowledge.", block)}`,
          "        for (int bit = 0; bit < 9; bit++) {",
          "            pin_write(clk, false);",
          "            pin_write(dio, bit < 8 && ((bytes[i] >> bit) & 1));",
          "            wait_us(5);",
          "            pin_write(clk, true);",
          "            wait_us(5);",
          "        }",
          "    }",
          "    pin_write(clk, false);",
          "    pin_write(dio, false);",
          "    wait_us(5);",
          "    pin_write(clk, true);",
          "    wait_us(5);",
          "    pin_write(dio, true);",
          "    wait_us(5);",
          "}",
          "",
          comment(
            "Shows two two-digit numbers with the colon between them, at full brightness.",
            block,
          ),
          "static void tm1637_show(int clk, int dio, int left, int right)",
          "{",
          "    const uint8_t mode[] = { 0x40 };",
          "    const uint8_t digits[] = {",
          "        0xC0,",
          "        SEGMENTS[left / 10 % 10],",
          "        (uint8_t)(SEGMENTS[left % 10] | 0x80),",
          "        SEGMENTS[right / 10 % 10],",
          "        SEGMENTS[right % 10],",
          "    };",
          "    const uint8_t on[] = { 0x8F };",
          "    tm1637_send(clk, dio, mode, 1);",
          "    tm1637_send(clk, dio, digits, 5);",
          "    tm1637_send(clk, dio, on, 1);",
          "}",
        ]
      : []),
    ...(n.max7219
      ? [
          "",
          comment("0 to 9 as 3 x 5 dots, a row per number.", block),
          `static const uint8_t DOTS[10][5] = { ${matrix("{", "}")} };`,
          "",
          comment(
            "Writes one MAX7219 register: 16 bits, highest first, latched as CS rises.",
            block,
          ),
          "static void max7219_write(int din, int cs, int clk, uint8_t address, uint8_t value)",
          "{",
          "    const unsigned word = ((unsigned)address << 8) | value;",
          "    pin_write(cs, false);",
          "    for (int bit = 15; bit >= 0; bit--) {",
          "        pin_write(clk, false);",
          "        pin_write(din, (word >> bit) & 1);",
          "        wait_us(1);",
          "        pin_write(clk, true);",
          "        wait_us(1);",
          "    }",
          "    pin_write(clk, false);",
          "    pin_write(cs, true);",
          "}",
          "",
          comment(
            "Test mode off, all eight rows scanned, no digit decoding, low brightness, display on.",
            block,
          ),
          "static void max7219_begin(int din, int cs, int clk)",
          "{",
          "    const uint8_t setup[5][2] = { {0x0F, 0}, {0x0B, 7}, {0x09, 0}, {0x0A, 1}, {0x0C, 1} };",
          "    for (int i = 0; i < 5; i++) max7219_write(din, cs, clk, setup[i][0], setup[i][1]);",
          "}",
          "",
          comment("Shows a two-digit number, all the matrix has room for.", block),
          "static void max7219_show(int din, int cs, int clk, int number)",
          "{",
          "    for (int row = 0; row < 8; row++) {",
          "        uint8_t dots = 0;",
          "        if (row >= 1 && row <= 5)",
          "            dots = (uint8_t)((DOTS[number / 10 % 10][row - 1] << 5) | (DOTS[number % 10][row - 1] << 1));",
          "        max7219_write(din, cs, clk, (uint8_t)(row + 1), dots);",
          "    }",
          "}",
        ]
      : []),
    ...(n.apa102
      ? [
          "",
          comment(
            "Sets one APA102: a start frame of zeros, brightness, blue, green, red, then an end frame of ones.",
            block,
          ),
          "static void apa102_show(int data, int clock, uint8_t red, uint8_t green, uint8_t blue)",
          "{",
          `    const uint8_t frame[12] = { 0, 0, 0, 0, 0xE0 | ${APA102_BRIGHTNESS}, blue, green, red, 0xFF, 0xFF, 0xFF, 0xFF };`,
          "    for (int i = 0; i < 12; i++)",
          "        for (int bit = 7; bit >= 0; bit--) {",
          "            pin_write(clock, false);",
          "            pin_write(data, (frame[i] >> bit) & 1);",
          "            wait_us(1);",
          "            pin_write(clock, true);",
          "            wait_us(1);",
          "        }",
          "    pin_write(clock, false);",
          "}",
        ]
      : []),
    ...(n.tone
      ? [
          "",
          comment(`A ${BEEP.milliseconds} ms beep at ${BEEP.hertz / 1000} kHz.`, block),
          "static void beep(int pin)",
          "{",
          `    for (int i = 0; i < ${CYCLES}; i++) {`,
          "        pin_write(pin, true);",
          `        wait_us(${HALF_PERIOD});`,
          "        pin_write(pin, false);",
          `        wait_us(${HALF_PERIOD});`,
          "    }",
          "}",
        ]
      : []),
  ];
};

/**
 * The calls a C or C++ program makes for its driven parts.
 * @param t - The board and what is connected to it.
 * @param pinName - The constant a part's signal pin is defined as.
 * @returns Lines for before the loop and for each time round it.
 */
export const cDriverCalls = (
  t: FirmwareTarget,
  pinName: (p: Peripheral, signal: string) => string,
): { setup: string[]; loop: string[] } => {
  const setup: string[] = [];
  const loop: string[] = needs(t).clock
    ? ["int left, right, second;", "clock_now(&left, &right, &second);"]
    : [];
  for (const p of t.peripherals) {
    if (!isDriven(p)) continue;
    const pins = drivenPins(p)
      .map(({ signal }) => pinName(p, signal))
      .join(", ");
    if (p.type === "tm1637") loop.push(`tm1637_show(${pins}, left, right);`);
    if (p.type === "max7219") {
      setup.push(`max7219_begin(${pins});`);
      loop.push(`max7219_show(${pins}, second % 2 ? right : left);`);
    }
    if (p.type === "apa102")
      loop.push(
        `apa102_show(${pins}, second % 3 == 0 ? 255 : 0, second % 3 == 1 ? 255 : 0, second % 3 == 2 ? 255 : 0);`,
      );
    if (p.type === "tone") {
      const alarm = alarmCall(p);
      loop.push(`${alarm ? `if (${alarm}) ` : ""}beep(${pins});`);
    }
  }
  return { setup, loop };
};

const T = "\t";

/**
 * The drivers in Go, for TinyGo and for Go on a Raspberry Pi: each pin is a function that sets its level.
 * @param t - The board and what is connected to it.
 * @returns Lines, empty when nothing needs a driver.
 */
export const goDrivers = (t: FirmwareTarget): string[] => {
  const n = needs(t);
  if (!n.any) return [];
  return [
    "// setPin drives an output pin high or low.",
    "type setPin func(high bool)",
    "",
    "// waitMicros spins, as sleeping is too coarse for these signals.",
    "func waitMicros(us int) {",
    `${T}for start := time.Now(); time.Since(start) < time.Duration(us)*time.Microsecond; {`,
    `${T}}`,
    "}",
    ...(n.clock
      ? [
          "",
          `// clockNow: ${clockComment(t.family)}`,
          ...(t.family === "raspberryPi"
            ? [
                "func clockNow() (left, right, second int) {",
                `${T}now := time.Now()`,
                `${T}return now.Hour(), now.Minute(), now.Second()`,
                "}",
              ]
            : [
                "var started = time.Now()",
                "",
                "func clockNow() (left, right, second int) {",
                `${T}s := int(time.Since(started).Seconds())`,
                `${T}return s / 60 % 100, s % 60, s % 60`,
                "}",
              ]),
        ]
      : []),
    ...(n.tm1637
      ? [
          "",
          "// The segments of 0 to 9: a in bit 0 to g in bit 6.",
          `var segments = [10]byte{${segments}}`,
          "",
          "// tm1637Send sends bytes, lowest bit first, between the TM1637's start and stop conditions.",
          "func tm1637Send(clk, dio setPin, bytes ...byte) {",
          `${T}clk(true)`,
          `${T}dio(true)`,
          `${T}waitMicros(5)`,
          `${T}dio(false)`,
          `${T}waitMicros(5)`,
          `${T}for _, b := range bytes {`,
          `${T}${T}// Eight data bits, then a ninth clock while the chip holds DIO low to acknowledge.`,
          `${T}${T}for bit := 0; bit < 9; bit++ {`,
          `${T}${T}${T}clk(false)`,
          `${T}${T}${T}dio(bit < 8 && b>>uint(bit)&1 == 1)`,
          `${T}${T}${T}waitMicros(5)`,
          `${T}${T}${T}clk(true)`,
          `${T}${T}${T}waitMicros(5)`,
          `${T}${T}}`,
          `${T}}`,
          `${T}clk(false)`,
          `${T}dio(false)`,
          `${T}waitMicros(5)`,
          `${T}clk(true)`,
          `${T}waitMicros(5)`,
          `${T}dio(true)`,
          `${T}waitMicros(5)`,
          "}",
          "",
          "// tm1637Show shows two two-digit numbers with the colon between them, at full brightness.",
          "func tm1637Show(clk, dio setPin, left, right int) {",
          `${T}tm1637Send(clk, dio, 0x40)`,
          `${T}tm1637Send(clk, dio, 0xC0, segments[left/10%10], segments[left%10]|0x80, segments[right/10%10], segments[right%10])`,
          `${T}tm1637Send(clk, dio, 0x8F)`,
          "}",
        ]
      : []),
    ...(n.max7219
      ? [
          "",
          "// 0 to 9 as 3 x 5 dots, a row per number.",
          `var dots = [10][5]byte{${matrix("{", "}")}}`,
          "",
          "// max7219Write writes one register: 16 bits, highest first, latched as CS rises.",
          "func max7219Write(din, cs, clk setPin, address, value byte) {",
          `${T}word := uint16(address)<<8 | uint16(value)`,
          `${T}cs(false)`,
          `${T}for bit := 15; bit >= 0; bit-- {`,
          `${T}${T}clk(false)`,
          `${T}${T}din(word>>uint(bit)&1 == 1)`,
          `${T}${T}waitMicros(1)`,
          `${T}${T}clk(true)`,
          `${T}${T}waitMicros(1)`,
          `${T}}`,
          `${T}clk(false)`,
          `${T}cs(true)`,
          "}",
          "",
          "// max7219Begin: test mode off, all rows scanned, no digit decoding, low brightness, display on.",
          "func max7219Begin(din, cs, clk setPin) {",
          `${T}for _, r := range [][2]byte{{0x0F, 0}, {0x0B, 7}, {0x09, 0}, {0x0A, 1}, {0x0C, 1}} {`,
          `${T}${T}max7219Write(din, cs, clk, r[0], r[1])`,
          `${T}}`,
          "}",
          "",
          "// max7219Show shows a two-digit number, all the matrix has room for.",
          "func max7219Show(din, cs, clk setPin, number int) {",
          `${T}for row := 0; row < 8; row++ {`,
          `${T}${T}var value byte`,
          `${T}${T}if row >= 1 && row <= 5 {`,
          `${T}${T}${T}value = dots[number/10%10][row-1]<<5 | dots[number%10][row-1]<<1`,
          `${T}${T}}`,
          `${T}${T}max7219Write(din, cs, clk, byte(row+1), value)`,
          `${T}}`,
          "}",
        ]
      : []),
    ...(n.apa102
      ? [
          "",
          "// apa102Show sets one LED: a start frame of zeros, brightness, blue, green, red, then an end frame of ones.",
          "func apa102Show(data, clock setPin, red, green, blue byte) {",
          `${T}for _, b := range []byte{0, 0, 0, 0, 0xE0 | ${APA102_BRIGHTNESS}, blue, green, red, 0xFF, 0xFF, 0xFF, 0xFF} {`,
          `${T}${T}for bit := 7; bit >= 0; bit-- {`,
          `${T}${T}${T}clock(false)`,
          `${T}${T}${T}data(b>>uint(bit)&1 == 1)`,
          `${T}${T}${T}waitMicros(1)`,
          `${T}${T}${T}clock(true)`,
          `${T}${T}${T}waitMicros(1)`,
          `${T}${T}}`,
          `${T}}`,
          `${T}clock(false)`,
          "}",
          "",
          "// colours are red, green and blue, shown in turn.",
          "var colours = [3][3]byte{{255, 0, 0}, {0, 255, 0}, {0, 0, 255}}",
        ]
      : []),
    ...(n.tone
      ? [
          "",
          `// beep sounds ${BEEP.milliseconds} ms at ${BEEP.hertz / 1000} kHz.`,
          "func beep(pin setPin) {",
          `${T}for i := 0; i < ${CYCLES}; i++ {`,
          `${T}${T}pin(true)`,
          `${T}${T}waitMicros(${HALF_PERIOD})`,
          `${T}${T}pin(false)`,
          `${T}${T}waitMicros(${HALF_PERIOD})`,
          `${T}}`,
          "}",
        ]
      : []),
  ];
};

/**
 * The calls a Go program makes for its driven parts.
 * @param t - The board and what is connected to it.
 * @param pinName - The `setPin` variable for a part's signal.
 * @returns Lines for before the loop and for each time round it.
 */
export const goDriverCalls = (
  t: FirmwareTarget,
  pinName: (p: Peripheral, signal: string) => string,
): { setup: string[]; loop: string[] } => {
  const n = needs(t);
  const setup: string[] = [];
  // Go refuses unused variables, so only the parts of the time that are shown get names.
  const loop: string[] = n.clock
    ? [`${n.digits ? "left, right" : "_, _"}, ${n.second ? "second" : "_"} := clockNow()`]
    : [];
  for (const p of t.peripherals) {
    if (!isDriven(p)) continue;
    const pins = drivenPins(p)
      .map(({ signal }) => pinName(p, signal))
      .join(", ");
    if (p.type === "tm1637") loop.push(`tm1637Show(${pins}, left, right)`);
    if (p.type === "max7219") {
      setup.push(`max7219Begin(${pins})`);
      loop.push(
        "if second%2 == 1 {",
        `${T}max7219Show(${pins}, right)`,
        "} else {",
        `${T}max7219Show(${pins}, left)`,
        "}",
      );
    }
    if (p.type === "apa102")
      loop.push(
        `apa102Show(${pins}, colours[second%3][0], colours[second%3][1], colours[second%3][2])`,
      );
    if (p.type === "tone") {
      const alarm = alarmCall(p, "alarmNow");
      loop.push(...(alarm ? [`if ${alarm} {`, `${T}beep(${pins})`, "}"] : [`beep(${pins})`]));
    }
  }
  return { setup, loop };
};

/**
 * The drivers in Rust: each pin is a closure that sets its level, so they need no pin types from a HAL.
 * @param t - The board and what is connected to it.
 * @returns Lines, empty when nothing needs a driver.
 */
export const rustDrivers = (t: FirmwareTarget): string[] => {
  const n = needs(t);
  if (!n.any) return [];
  const pin = "&mut dyn FnMut(bool)";
  return [
    "/// Spins, as sleeping is too coarse for these signals.",
    "fn wait_us(us: u64) {",
    "    let start = Instant::now();",
    "    while start.elapsed() < Duration::from_micros(us) {}",
    "}",
    ...(n.clock && t.family === "raspberryPi"
      ? [
          "",
          `/// ${clockComment(t.family)}`,
          "fn clock_now() -> (usize, usize, usize) {",
          "    let now = chrono::Local::now();",
          "    (now.hour() as usize, now.minute() as usize, now.second() as usize)",
          "}",
        ]
      : []),
    ...(n.clock && t.family !== "raspberryPi"
      ? [
          "",
          `/// ${clockComment(t.family)}`,
          "fn clock_now(started: Instant) -> (usize, usize, usize) {",
          "    let s = started.elapsed().as_secs() as usize;",
          "    (s / 60 % 100, s % 60, s % 60)",
          "}",
        ]
      : []),
    ...(n.tm1637
      ? [
          "",
          "/// The segments of 0 to 9: a in bit 0 to g in bit 6.",
          `const SEGMENTS: [u8; 10] = [${segments}];`,
          "",
          "/// Sends bytes to a TM1637, lowest bit first, between its start and stop conditions.",
          `fn tm1637_send(clk: ${pin}, dio: ${pin}, bytes: &[u8]) {`,
          "    clk(true);",
          "    dio(true);",
          "    wait_us(5);",
          "    dio(false);",
          "    wait_us(5);",
          "    for byte in bytes {",
          "        // Eight data bits, then a ninth clock while the chip holds DIO low to acknowledge.",
          "        for bit in 0..9 {",
          "            clk(false);",
          "            dio(bit < 8 && (byte >> bit) & 1 == 1);",
          "            wait_us(5);",
          "            clk(true);",
          "            wait_us(5);",
          "        }",
          "    }",
          "    clk(false);",
          "    dio(false);",
          "    wait_us(5);",
          "    clk(true);",
          "    wait_us(5);",
          "    dio(true);",
          "    wait_us(5);",
          "}",
          "",
          "/// Shows two two-digit numbers with the colon between them, at full brightness.",
          `fn tm1637_show(clk: ${pin}, dio: ${pin}, left: usize, right: usize) {`,
          "    tm1637_send(clk, dio, &[0x40]);",
          "    tm1637_send(",
          "        clk,",
          "        dio,",
          "        &[",
          "            0xC0,",
          "            SEGMENTS[left / 10 % 10],",
          "            SEGMENTS[left % 10] | 0x80,",
          "            SEGMENTS[right / 10 % 10],",
          "            SEGMENTS[right % 10],",
          "        ],",
          "    );",
          "    tm1637_send(clk, dio, &[0x8F]);",
          "}",
        ]
      : []),
    ...(n.max7219
      ? [
          "",
          "/// 0 to 9 as 3 x 5 dots, a row per number.",
          `const DOTS: [[u8; 5]; 10] = [${matrix("[", "]")}];`,
          "",
          "/// Writes one MAX7219 register: 16 bits, highest first, latched as CS rises.",
          `fn max7219_write(din: ${pin}, cs: ${pin}, clk: ${pin}, address: u8, value: u8) {`,
          "    let word = u16::from(address) << 8 | u16::from(value);",
          "    cs(false);",
          "    for bit in (0..16).rev() {",
          "        clk(false);",
          "        din((word >> bit) & 1 == 1);",
          "        wait_us(1);",
          "        clk(true);",
          "        wait_us(1);",
          "    }",
          "    clk(false);",
          "    cs(true);",
          "}",
          "",
          "/// Test mode off, all eight rows scanned, no digit decoding, low brightness, display on.",
          `fn max7219_begin(din: ${pin}, cs: ${pin}, clk: ${pin}) {`,
          "    for (address, value) in [(0x0F, 0), (0x0B, 7), (0x09, 0), (0x0A, 1), (0x0C, 1)] {",
          "        max7219_write(din, cs, clk, address, value);",
          "    }",
          "}",
          "",
          "/// Shows a two-digit number, all the matrix has room for.",
          `fn max7219_show(din: ${pin}, cs: ${pin}, clk: ${pin}, number: usize) {`,
          "    for row in 0..8 {",
          "        let dots = if (1..=5).contains(&row) {",
          "            DOTS[number / 10 % 10][row - 1] << 5 | DOTS[number % 10][row - 1] << 1",
          "        } else {",
          "            0",
          "        };",
          "        max7219_write(din, cs, clk, row as u8 + 1, dots);",
          "    }",
          "}",
        ]
      : []),
    ...(n.apa102
      ? [
          "",
          "/// Red, green and blue, shown in turn.",
          "const COLOURS: [[u8; 3]; 3] = [[255, 0, 0], [0, 255, 0], [0, 0, 255]];",
          "",
          "/// Sets one APA102: a start frame of zeros, brightness, blue, green, red, then an end frame of ones.",
          `fn apa102_show(data: ${pin}, clock: ${pin}, [red, green, blue]: [u8; 3]) {`,
          `    let frame = [0, 0, 0, 0, 0xE0 | ${APA102_BRIGHTNESS}, blue, green, red, 0xFF, 0xFF, 0xFF, 0xFF];`,
          "    for byte in frame {",
          "        for bit in (0..8).rev() {",
          "            clock(false);",
          "            data((byte >> bit) & 1 == 1);",
          "            wait_us(1);",
          "            clock(true);",
          "            wait_us(1);",
          "        }",
          "    }",
          "    clock(false);",
          "}",
        ]
      : []),
    ...(n.tone
      ? [
          "",
          `/// A ${BEEP.milliseconds} ms beep at ${BEEP.hertz / 1000} kHz.`,
          `fn beep(pin: ${pin}) {`,
          `    for _ in 0..${CYCLES} {`,
          "        pin(true);",
          `        wait_us(${HALF_PERIOD});`,
          "        pin(false);",
          `        wait_us(${HALF_PERIOD});`,
          "    }",
          "}",
        ]
      : []),
  ];
};

/**
 * The calls a Rust program makes for its driven parts.
 * @param t - The board and what is connected to it.
 * @param pinName - The variable for a part's signal pin.
 * @param set - An expression that sets a pin, by its variable, to the boolean `high`.
 * @returns Lines for before the loop and for each time round it.
 */
export const rustDriverCalls = (
  t: FirmwareTarget,
  pinName: (p: Peripheral, signal: string) => string,
  set: (pin: string) => string,
): { setup: string[]; loop: string[] } => {
  const n = needs(t);
  const pi = t.family === "raspberryPi";
  const setup: string[] = n.clock && !pi ? ["let started = Instant::now();"] : [];
  const loop: string[] = n.clock
    ? [
        `let (${n.digits ? "left, right" : "_, _"}, ${n.second ? "second" : "_"}) = clock_now(${pi ? "" : "started"});`,
      ]
    : [];
  for (const p of t.peripherals) {
    if (!isDriven(p)) continue;
    const pins = drivenPins(p)
      .map(({ signal }) => `&mut |high| ${set(pinName(p, signal))}`)
      .join(", ");
    if (p.type === "tm1637") loop.push(`tm1637_show(${pins}, left, right);`);
    if (p.type === "max7219") {
      setup.push(`max7219_begin(${pins});`);
      loop.push(`max7219_show(${pins}, if second % 2 == 1 { right } else { left });`);
    }
    if (p.type === "apa102") loop.push(`apa102_show(${pins}, COLOURS[second % 3]);`);
    if (p.type === "tone") {
      const alarm = alarmCall(p);
      loop.push(...(alarm ? [`if ${alarm} {`, `    beep(${pins});`, "}"] : [`beep(${pins});`]));
    }
  }
  return { setup, loop };
};

/**
 * What a Rust program with driven parts needs beyond the board's own crate.
 * @param t - The board and what is connected to it.
 * @returns Whether it reads the clock through the `chrono` crate, and whether it times anything.
 */
export const rustNeeds = (t: FirmwareTarget) => {
  const n = needs(t);
  return { chrono: (n.clock && t.family === "raspberryPi") || hasAlarm(t), timing: n.any };
};

/**
 * The drivers in Java, for Pi4J on a Raspberry Pi.
 * @param t - The board and what is connected to it.
 * @returns Lines, empty when nothing needs a driver.
 */
export const javaDrivers = (t: FirmwareTarget): string[] => {
  const n = needs(t);
  if (!n.any) return [];
  return [
    "/** Spins, as sleeping is too coarse for these signals. */",
    "static void waitMicros(int us) {",
    "    long end = System.nanoTime() + us * 1000L;",
    "    while (System.nanoTime() < end) Thread.onSpinWait();",
    "}",
    ...(n.tm1637
      ? [
          "",
          "/** The segments of 0 to 9: a in bit 0 to g in bit 6. */",
          `static final int[] SEGMENTS = {${segments}};`,
          "",
          "/** Sends bytes to a TM1637, lowest bit first, between its start and stop conditions. */",
          "static void tm1637Send(DigitalOutput clk, DigitalOutput dio, int... bytes) {",
          "    clk.setState(true);",
          "    dio.setState(true);",
          "    waitMicros(5);",
          "    dio.setState(false);",
          "    waitMicros(5);",
          "    for (int value : bytes)",
          "        // Eight data bits, then a ninth clock while the chip holds DIO low to acknowledge.",
          "        for (int bit = 0; bit < 9; bit++) {",
          "            clk.setState(false);",
          "            dio.setState(bit < 8 && (value >> bit & 1) == 1);",
          "            waitMicros(5);",
          "            clk.setState(true);",
          "            waitMicros(5);",
          "        }",
          "    clk.setState(false);",
          "    dio.setState(false);",
          "    waitMicros(5);",
          "    clk.setState(true);",
          "    waitMicros(5);",
          "    dio.setState(true);",
          "    waitMicros(5);",
          "}",
          "",
          "/** Shows two two-digit numbers with the colon between them, at full brightness. */",
          "static void tm1637Show(DigitalOutput clk, DigitalOutput dio, int left, int right) {",
          "    tm1637Send(clk, dio, 0x40);",
          "    tm1637Send(clk, dio, 0xC0, SEGMENTS[left / 10], SEGMENTS[left % 10] | 0x80,",
          "        SEGMENTS[right / 10], SEGMENTS[right % 10]);",
          "    tm1637Send(clk, dio, 0x8F);",
          "}",
        ]
      : []),
    ...(n.max7219
      ? [
          "",
          "/** 0 to 9 as 3 x 5 dots, a row per number. */",
          `static final int[][] DOTS = {${matrix("{", "}")}};`,
          "",
          "/** Writes one MAX7219 register: 16 bits, highest first, latched as CS rises. */",
          "static void max7219Write(DigitalOutput din, DigitalOutput cs, DigitalOutput clk, int address, int value) {",
          "    int word = address << 8 | value;",
          "    cs.setState(false);",
          "    for (int bit = 15; bit >= 0; bit--) {",
          "        clk.setState(false);",
          "        din.setState((word >> bit & 1) == 1);",
          "        waitMicros(1);",
          "        clk.setState(true);",
          "        waitMicros(1);",
          "    }",
          "    clk.setState(false);",
          "    cs.setState(true);",
          "}",
          "",
          "/** Test mode off, all eight rows scanned, no digit decoding, low brightness, display on. */",
          "static void max7219Begin(DigitalOutput din, DigitalOutput cs, DigitalOutput clk) {",
          "    for (int[] r : new int[][] {{0x0F, 0}, {0x0B, 7}, {0x09, 0}, {0x0A, 1}, {0x0C, 1}})",
          "        max7219Write(din, cs, clk, r[0], r[1]);",
          "}",
          "",
          "/** Shows a two-digit number, all the matrix has room for. */",
          "static void max7219Show(DigitalOutput din, DigitalOutput cs, DigitalOutput clk, int number) {",
          "    for (int row = 0; row < 8; row++) {",
          "        int dots = row >= 1 && row <= 5",
          "            ? DOTS[number / 10][row - 1] << 5 | DOTS[number % 10][row - 1] << 1",
          "            : 0;",
          "        max7219Write(din, cs, clk, row + 1, dots);",
          "    }",
          "}",
        ]
      : []),
    ...(n.apa102
      ? [
          "",
          "/** Sets one APA102: a start frame of zeros, brightness, blue, green, red, then an end frame of ones. */",
          "static void apa102Show(DigitalOutput data, DigitalOutput clock, int red, int green, int blue) {",
          `    int[] frame = {0, 0, 0, 0, 0xE0 | ${APA102_BRIGHTNESS}, blue, green, red, 0xFF, 0xFF, 0xFF, 0xFF};`,
          "    for (int value : frame)",
          "        for (int bit = 7; bit >= 0; bit--) {",
          "            clock.setState(false);",
          "            data.setState((value >> bit & 1) == 1);",
          "            waitMicros(1);",
          "            clock.setState(true);",
          "            waitMicros(1);",
          "        }",
          "    clock.setState(false);",
          "}",
        ]
      : []),
    ...(n.tone
      ? [
          "",
          `/** A ${BEEP.milliseconds} ms beep at ${BEEP.hertz / 1000} kHz. */`,
          "static void beep(DigitalOutput pin) {",
          `    for (int i = 0; i < ${CYCLES}; i++) {`,
          "        pin.setState(true);",
          `        waitMicros(${HALF_PERIOD});`,
          "        pin.setState(false);",
          `        waitMicros(${HALF_PERIOD});`,
          "    }",
          "}",
        ]
      : []),
  ];
};

/**
 * The calls a Java program makes for its driven parts.
 * @param t - The board and what is connected to it.
 * @param pinName - The variable for a part's signal pin.
 * @returns Lines for before the loop and for each time round it, and whether it reads the clock.
 */
export const javaDriverCalls = (
  t: FirmwareTarget,
  pinName: (p: Peripheral, signal: string) => string,
): { setup: string[]; loop: string[]; clock: boolean } => {
  const { clock } = needs(t);
  const setup: string[] = [];
  const loop: string[] = clock ? ["LocalTime now = LocalTime.now();"] : [];
  for (const p of t.peripherals) {
    if (!isDriven(p)) continue;
    const pins = drivenPins(p)
      .map(({ signal }) => pinName(p, signal))
      .join(", ");
    if (p.type === "tm1637") loop.push(`tm1637Show(${pins}, now.getHour(), now.getMinute());`);
    if (p.type === "max7219") {
      setup.push(`max7219Begin(${pins});`);
      loop.push(
        `max7219Show(${pins}, now.getSecond() % 2 == 1 ? now.getMinute() : now.getHour());`,
      );
    }
    if (p.type === "apa102")
      loop.push(
        "int colour = now.getSecond() % 3;",
        `apa102Show(${pins}, colour == 0 ? 255 : 0, colour == 1 ? 255 : 0, colour == 2 ? 255 : 0);`,
      );
    if (p.type === "tone") {
      const alarm = alarmCall(p, "alarmNow");
      loop.push(`${alarm ? `if (${alarm}) ` : ""}beep(${pins});`);
    }
  }
  return { setup, loop, clock };
};
