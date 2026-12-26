/** Loudness of one buzzer, as a fraction of full scale: a square wave is harsh, so it is kept well down. */
const LEVEL = 0.035;
/** How fast a tone starts and stops, in seconds, so it doesn't click. */
const FADE = 0.004;

type Voice = { oscillator: OscillatorNode; gain: GainNode };

/** Plays buzzers' tones: a square wave each, through a filter that thins it out as a small buzzer's case does. */
export class BuzzerPlayer {
  private context: AudioContext | null = null;
  private output: AudioNode | null = null;
  private readonly voices = new Map<string, Voice>();

  /**
   * Starts the audio output. Browsers only allow sound after the user has clicked or pressed a key on the page, so
   * call it from such an event; before one, tones are silent.
   */
  unlock() {
    if (typeof AudioContext === "undefined") return;
    if (!this.context) {
      this.context = new AudioContext();
      const filter = this.context.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 2600;
      filter.Q.value = 0.8;
      filter.connect(this.context.destination);
      this.output = filter;
    }
    if (this.context.state === "suspended") void this.context.resume();
  }

  /**
   * Sets what a buzzer is playing.
   * @param id - The buzzer's component ID.
   * @param frequency - Its tone in hertz, or 0 for silence.
   */
  set(id: string, frequency: number) {
    const { context, output } = this;
    if (!context || !output) return;
    let voice = this.voices.get(id);
    if (!voice) {
      if (!frequency) return;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "square";
      gain.gain.value = 0;
      oscillator.connect(gain).connect(output);
      oscillator.start();
      voice = { oscillator, gain };
      this.voices.set(id, voice);
    }
    if (frequency) voice.oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    voice.gain.gain.setTargetAtTime(frequency ? LEVEL : 0, context.currentTime, FADE);
  }

  /** Silences and drops every buzzer not in `ids`. */
  keepOnly(ids: ReadonlySet<string>) {
    for (const [id, { oscillator, gain }] of this.voices) {
      if (ids.has(id)) continue;
      oscillator.stop();
      oscillator.disconnect();
      gain.disconnect();
      this.voices.delete(id);
    }
  }

  /** Stops everything and releases the audio output. */
  dispose() {
    this.keepOnly(new Set());
    void this.context?.close();
    this.context = null;
    this.output = null;
  }
}
