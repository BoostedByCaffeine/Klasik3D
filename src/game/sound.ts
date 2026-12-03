// Offline-Ready Realistic Multi-Layered Audio Sample, Granular Synthesis Weather Engine
// & Internal Vinyl Music Synthesizer for Klasik 3D
// Pre-bakes high-definition PCM AudioBuffers (100% offline PWA & Android APK compatible)
// for Granular Weather Textures (Rhythmic Raindrops on Roof for 'rainy', Distant Birds & Wind Chimes for 'morning'/'golden'),
// Customer Sounds, Step-by-Step Barista Brewing, and Multi-Preset Internal Vinyl Music.

import { WeatherMode, isRainyWeather } from './rules';

export type GranularGrainType =
  | 'roof_raindrop'
  | 'skylight_patter'
  | 'gutter_drip'
  | 'distant_bird'
  | 'wind_chime';

export interface GranularWeatherParams {
  grainType: GranularGrainType;
  intervalMs: number;
  durationSec: number;
  carrierFreqHz: number;
  filterFreqHz: number;
  filterQ: number;
  pan: number;
  gain: number;
  pitchEndRatio: number;
}

// Pure deterministic helper for unit-testing and driving real-time granular weather synthesis
export function computeGranularWeatherParams(
  weather: WeatherMode,
  stepIndex: number
): GranularWeatherParams {
  const idx = Math.abs(Math.floor(stepIndex));
  // Golden-ratio pseudo-random sequence in [0, 1) for organic non-repeating grain placement
  const hash1 = (idx * 0.618033988749895) % 1;
  const hash2 = (idx * 0.381966011250105 + 0.23) % 1;
  const pan = Number(((hash1 * 2 - 1) * 0.78).toFixed(3));

  if (isRainyWeather(weather)) {
    // Polyrhythmic 8-step roof raindrop pattern (rhythmic drops on corrugated polycarbonate/timber pergola roof)
    const isNightRain = weather === 'rainy-night';
    const rhythmPattern = isNightRain
      ? [78, 108, 66, 138, 86, 104, 62, 152]
      : [85, 115, 70, 145, 90, 110, 65, 160];
    const baseInterval = rhythmPattern[idx % rhythmPattern.length];
    const isGutterDrip = idx % 7 === 0;
    const isSkylight = idx % 3 === 1;

    if (isGutterDrip) {
      return {
        grainType: 'gutter_drip',
        intervalMs: baseInterval + Math.round(hash2 * 35),
        durationSec: Number((0.065 + hash1 * 0.035).toFixed(3)),
        carrierFreqHz: Math.round(620 + hash2 * 540),
        filterFreqHz: Math.round(980 + hash1 * 620),
        filterQ: 4.2,
        pan,
        gain: weather === 'rainy-night' ? 0.025 : 0.022,
        pitchEndRatio: 1.42, // Classic rising water-drop bubble inflection
      };
    }

    if (isSkylight) {
      return {
        grainType: 'skylight_patter',
        intervalMs: baseInterval + Math.round(hash1 * 25),
        durationSec: Number((0.028 + hash2 * 0.024).toFixed(3)),
        carrierFreqHz: Math.round(880 + hash1 * 640),
        filterFreqHz: Math.round(1350 + hash2 * 700),
        filterQ: 2.6,
        pan,
        gain: weather === 'rainy-night' ? 0.019 : 0.016,
        pitchEndRatio: 0.82,
      };
    }

    return {
      grainType: 'roof_raindrop',
      intervalMs: baseInterval + Math.round(hash2 * 20),
      durationSec: Number((0.038 + hash1 * 0.032).toFixed(3)),
      carrierFreqHz: Math.round(310 + hash2 * 290),
      filterFreqHz: Math.round(480 + hash1 * 420),
      filterQ: 3.1,
      pan,
      gain: weather === 'rainy-night' ? 0.027 : 0.024,
      pitchEndRatio: 0.68, // Woody/metallic roof thud decay
    };
  }

  // Clear Night Shift: Soft nocturnal pentatonic wind chimes (no daytime birds)
  const pentatonicChimes = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0]; // C6, D6, E6, G6, A6, C7
  if (weather === 'night') {
    const chimeFreq = pentatonicChimes[idx % pentatonicChimes.length] * 0.5;
    return {
      grainType: 'wind_chime',
      intervalMs: 420 + Math.round(hash1 * 280),
      durationSec: Number((0.28 + hash2 * 0.16).toFixed(3)),
      carrierFreqHz: chimeFreq,
      filterFreqHz: Math.round(chimeFreq * 1.25),
      filterQ: 4.8,
      pan,
      gain: 0.01,
      pitchEndRatio: 0.992,
    };
  }

  // Sunny modes ('morning' or 'golden'): Distant garden birds & pentatonic bamboo/brass wind chimes
  const isBirdGrain = idx % 3 === 0;

  if (isBirdGrain) {
    const baseBirdFreq = (weather === 'morning' ? 2450 : 2180) + Math.round(hash1 * 880);
    return {
      grainType: 'distant_bird',
      intervalMs: (weather === 'morning' ? 260 : 320) + Math.round(hash2 * 220),
      durationSec: Number((0.075 + hash1 * 0.045).toFixed(3)),
      carrierFreqHz: baseBirdFreq,
      filterFreqHz: Math.round(baseBirdFreq * 1.15),
      filterQ: 3.8,
      pan,
      gain: 0.014,
      pitchEndRatio: hash2 > 0.45 ? 1.24 : 0.88,
    };
  }

  const chimeFreq = pentatonicChimes[idx % pentatonicChimes.length];
  return {
    grainType: 'wind_chime',
    intervalMs: (weather === 'golden' ? 210 : 250) + Math.round(hash1 * 180),
    durationSec: Number((0.22 + hash2 * 0.16).toFixed(3)),
    carrierFreqHz: chimeFreq,
    filterFreqHz: Math.round(chimeFreq * 1.35),
    filterQ: 5.5,
    pan,
    gain: 0.013,
    pitchEndRatio: 0.995,
  };
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private isMuted = false;
  private isSpotifyDucking = false;
  private ambienceVolume = 0.7;
  private currentWeather: WeatherMode = 'morning';
  private activePresetId = 'garage-lofi-morning';
  private activeRpm: 33 | 45 = 33;

  // Pre-baked offline PCM sample buffers
  private buffersPrepared = false;
  private beanCrunchBuffer: AudioBuffer | null = null;
  private waterPourBuffer: AudioBuffer | null = null;
  private steamNoiseBuffer: AudioBuffer | null = null;
  private rainLoopBuffer: AudioBuffer | null = null;
  private cafeMurmurBuffer: AudioBuffer | null = null;
  private vinylCrackleBuffer: AudioBuffer | null = null;

  // Pre-baked Hann-windowed micro-grain buffers for Granular Weather Synthesis
  private roofDropGrainBuffer: AudioBuffer | null = null;
  private chimeShimmerGrainBuffer: AudioBuffer | null = null;

  // Active environmental & granular synthesis loops
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceSource: AudioBufferSourceNode | null = null;
  private granularMasterGain: GainNode | null = null;
  private granularTimer: number | null = null;
  private granularStepIndex = 0;
  private granularActive = false;

  // Analog vinyl crackle loop
  private crackleEnabled = false;
  private crackleSource: AudioBufferSourceNode | null = null;
  private crackleGain: GainNode | null = null;
  private lastBrushSfxMs = 0;

  private lofiInterval: number | null = null;
  private chordIndex = 0;

  // Phase 6: Hybrid Local Audio + Procedural Fallback for Champy the Cafe Cat
  private champyPurrBuffer: AudioBuffer | null = null;
  private champyGreetBuffers: AudioBuffer[] = [];
  private champyChirpBuffers: AudioBuffer[] = [];
  private champyLoaded = false;
  private lastChampyMeowMs = 0;
  private lastChampyPurrMs = 0;
  private lastGreetIdx = -1;
  private lastChirpIdx = -1;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.buffersPrepared) {
      this.prepareOfflineSampleLibrary(this.ctx);
    }
    if (this.ctx && !this.champyLoaded) {
      void this.preloadChampyAudio();
    }
    return this.ctx;
  }

  /** Exposes the shared, user-gesture-unlocked Web AudioContext for scenery audio nodes (e.g. Favela boombox). */
  public getSharedAudioContext(): AudioContext | null {
    return this.ensureContext();
  }

  // Generates realistic multi-layered PCM AudioBuffers & Hann-windowed Granular Synthesis buffers in memory
  private prepareOfflineSampleLibrary(ctx: AudioContext) {
    this.buffersPrepared = true;
    const sr = ctx.sampleRate;

    // 1. Roasted Coffee Bean Crunch Sample Buffer (1.2s of granular impulse crackles)
    this.beanCrunchBuffer = ctx.createBuffer(1, Math.floor(sr * 1.2), sr);
    const crunchData = this.beanCrunchBuffer.getChannelData(0);
    for (let i = 0; i < crunchData.length; i++) {
      const grain = Math.random() < 0.045 ? (Math.random() * 2 - 1) * 0.95 : 0;
      const prev = i > 0 ? crunchData[i - 1] * 0.72 : 0;
      crunchData[i] = grain + prev + (Math.random() * 2 - 1) * 0.15;
    }

    // 2. Hot Water / Espresso / Tea Pouring Bubbling Buffer (1.5s)
    this.waterPourBuffer = ctx.createBuffer(1, Math.floor(sr * 1.5), sr);
    const pourData = this.waterPourBuffer.getChannelData(0);
    let bubblePhase = 0;
    let bubbleFreq = 420;
    for (let i = 0; i < pourData.length; i++) {
      if (Math.random() < 0.008) {
        bubbleFreq = 320 + Math.random() * 680;
      }
      bubbleFreq += 0.12;
      bubblePhase += (2 * Math.PI * bubbleFreq) / sr;
      const droplet = Math.sin(bubblePhase) * 0.35;
      const pinkNoise = (Math.random() * 2 - 1) * 0.25;
      pourData[i] = (droplet + pinkNoise) * Math.sin((i / pourData.length) * Math.PI);
    }

    // 3. High-Pressure Steam & Vortex Cavitation Buffer (1.5s)
    this.steamNoiseBuffer = ctx.createBuffer(1, Math.floor(sr * 1.5), sr);
    const steamData = this.steamNoiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < steamData.length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.96 * b0 + white * 0.18;
      b1 = 0.85 * b1 + white * 0.32;
      steamData[i] = (white * 0.5 + b0 + b1) * 0.45;
    }

    // 4. Skylight Rain & Patter Loop Buffer (3.0s seamless loop)
    this.rainLoopBuffer = ctx.createBuffer(1, Math.floor(sr * 3.0), sr);
    const rainData = this.rainLoopBuffer.getChannelData(0);
    let rPrev = 0;
    for (let i = 0; i < rainData.length; i++) {
      const w = Math.random() * 2 - 1;
      const drop = Math.random() < 0.004 ? (Math.random() * 2 - 1) * 0.8 : 0;
      rPrev = 0.88 * rPrev + w * 0.12;
      rainData[i] = (rPrev + drop) * 0.5;
    }

    // 5. Cozy Cafe Ambience & Warm Murmur Loop Buffer (4.0s seamless loop)
    this.cafeMurmurBuffer = ctx.createBuffer(1, Math.floor(sr * 4.0), sr);
    const murmurData = this.cafeMurmurBuffer.getChannelData(0);
    let m0 = 0;
    let m1 = 0;
    for (let i = 0; i < murmurData.length; i++) {
      const t = i / sr;
      const mod = 0.55 + 0.45 * Math.sin(t * Math.PI * 1.5) * Math.cos(t * Math.PI * 0.7);
      const w = Math.random() * 2 - 1;
      m0 = 0.992 * m0 + w * 0.008;
      m1 = 0.96 * m1 + m0 * 0.04;
      murmurData[i] = m1 * mod * 2.2;
    }

    // 6. Hann-Windowed Roof Raindrop Micro-Grain Buffer (0.09s)
    const dropLen = Math.floor(sr * 0.09);
    this.roofDropGrainBuffer = ctx.createBuffer(1, dropLen, sr);
    const dropData = this.roofDropGrainBuffer.getChannelData(0);
    for (let i = 0; i < dropLen; i++) {
      const norm = i / dropLen;
      // Raised-cosine Hann window with fast impact transient
      const hann = 0.5 * (1 - Math.cos(2 * Math.PI * norm));
      const decay = Math.exp(-norm * 7.5);
      const modalResonance =
        Math.sin(2 * Math.PI * 380 * (i / sr)) * 0.6 +
        Math.sin(2 * Math.PI * 820 * (i / sr)) * 0.3;
      const noiseBurst = (Math.random() * 2 - 1) * 0.5;
      dropData[i] = (modalResonance + noiseBurst) * hann * decay;
    }

    // 7. Hann-Windowed Metallic/Bamboo Wind Chime Grain Buffer (0.35s)
    const chimeLen = Math.floor(sr * 0.35);
    this.chimeShimmerGrainBuffer = ctx.createBuffer(1, chimeLen, sr);
    const chimeData = this.chimeShimmerGrainBuffer.getChannelData(0);
    for (let i = 0; i < chimeLen; i++) {
      const norm = i / chimeLen;
      const hann = 0.5 * (1 - Math.cos(2 * Math.PI * norm));
      const decay = Math.exp(-norm * 4.2);
      // Inharmonic overtone ratios of a hollow brass/bamboo wind chime tube (1 : 2.76 : 5.40)
      const t = i / sr;
      const partial1 = Math.sin(2 * Math.PI * 1046.5 * t);
      const partial2 = Math.sin(2 * Math.PI * 2888.3 * t) * 0.35;
      const partial3 = Math.sin(2 * Math.PI * 5651.1 * t) * 0.15;
      chimeData[i] = (partial1 + partial2 + partial3) * hann * decay * 0.7;
    }

    // 8. Analog Vinyl Dust Crackle & Warm Surface Hiss Buffer (3.5s seamless loop)
    const crackleLen = Math.floor(sr * 3.5);
    this.vinylCrackleBuffer = ctx.createBuffer(1, crackleLen, sr);
    const crackleData = this.vinylCrackleBuffer.getChannelData(0);
    let cPrev = 0;
    for (let i = 0; i < crackleLen; i++) {
      const white = Math.random() * 2 - 1;
      cPrev = 0.75 * cPrev + white * 0.25;
      const pop =
        Math.random() < 0.00045
          ? (Math.random() * 2 - 1) * (0.55 + Math.random() * 0.45)
          : Math.random() < 0.0018
          ? (Math.random() * 2 - 1) * 0.18
          : 0;
      crackleData[i] = cPrev * 0.055 + pop;
    }
  }

  public init() {
    this.ensureContext();
  }

  private outdoorAmbienceBoost = false;

  public setOutdoorAmbienceBoost(boosted: boolean) {
    this.outdoorAmbienceBoost = boosted;
    this.applyAmbienceGains();
  }

  public setAmbienceVolume(vol: number) {
    this.ambienceVolume = Math.max(0, Math.min(1, vol));
    this.applyAmbienceGains();
  }

  public getAmbienceVolume(): number {
    return this.ambienceVolume;
  }

  private applyAmbienceGains() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const scale = this.isMuted ? 0 : this.ambienceVolume;
    const outRainMult = this.outdoorAmbienceBoost ? 1.55 : 1.0;
    const outMurmurMult = this.outdoorAmbienceBoost ? 0.35 : 1.0;
    const outGranularMult = this.outdoorAmbienceBoost ? 1.45 : 1.0;
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(0.055 * scale * outRainMult, now, 0.14);
    }
    if (this.ambienceGain) {
      this.ambienceGain.gain.setTargetAtTime(0.038 * scale * outMurmurMult, now, 0.14);
    }
    if (this.granularMasterGain) {
      this.granularMasterGain.gain.setTargetAtTime(1.1 * scale * outGranularMult, now, 0.14);
    }
    if (this.crackleGain) {
      this.crackleGain.gain.setTargetAtTime(
        this.crackleEnabled && !this.isMuted ? (this.outdoorAmbienceBoost ? 0.04 : 0.14) : 0,
        now,
        0.12
      );
    }
  }

  public setVinylCrackleEnabled(enabled: boolean) {
    this.crackleEnabled = enabled;
    if (!enabled) {
      if (this.crackleSource) {
        try {
          this.crackleSource.stop();
        } catch {
          // ignore
        }
        this.crackleSource = null;
      }
      if (this.crackleGain && this.ctx) {
        this.crackleGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      }
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.vinylCrackleBuffer) return;
    if (!this.crackleSource) {
      const src = ctx.createBufferSource();
      src.buffer = this.vinylCrackleBuffer;
      src.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1100, ctx.currentTime);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(6200, ctx.currentTime);

      const g = ctx.createGain();
      g.gain.setValueAtTime(this.isMuted ? 0 : 0.14, ctx.currentTime);

      src.connect(hp).connect(lp).connect(g).connect(ctx.destination);
      src.start();
      this.crackleSource = src;
      this.crackleGain = g;
    } else if (this.crackleGain) {
      this.crackleGain.gain.setTargetAtTime(this.isMuted ? 0 : 0.14, ctx.currentTime, 0.08);
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    this.applyAmbienceGains();
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  public setSpotifyDucking(active: boolean) {
    this.isSpotifyDucking = active;
  }

  public setVinylTrackProfile(presetId: string, rpm: 33 | 45) {
    this.activePresetId = presetId;
    this.activeRpm = rpm;
  }

  // 1. BURR GRINDER: Tactile motor torque + roasted coffee bean crunch sample layer
  public playGrind(durationSec = 1.15) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(94, now);
    osc.frequency.linearRampToValueAtTime(112, now + durationSec * 0.35);
    osc.frequency.linearRampToValueAtTime(89, now + durationSec);

    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(47, now);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(360, now);
    filter.Q.setValueAtTime(2.2, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.05);
    gain.gain.setValueAtTime(0.14, now + durationSec - 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(filter);
    subOsc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    subOsc.start(now);
    osc.stop(now + durationSec);
    subOsc.stop(now + durationSec);

    if (this.beanCrunchBuffer) {
      const crunchSrc = ctx.createBufferSource();
      crunchSrc.buffer = this.beanCrunchBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(1450, now);
      hp.Q.setValueAtTime(1.1, now);

      const crunchGain = ctx.createGain();
      crunchGain.gain.setValueAtTime(0.001, now);
      crunchGain.gain.exponentialRampToValueAtTime(0.16, now + 0.06);
      crunchGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      crunchSrc.connect(hp);
      hp.connect(crunchGain);
      crunchGain.connect(ctx.destination);
      crunchSrc.start(now);
      crunchSrc.stop(now + durationSec);
    }
  }

  // 2. CALIBRATED TAMP: Heavy 30-lb compression thud + metallic click
  public playTamp() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const clickOsc = ctx.createOscillator();
    const gain = ctx.createGain();
    const clickGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.15);

    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(1850, now + 0.04);
    clickOsc.frequency.exponentialRampToValueAtTime(920, now + 0.09);
    clickGain.gain.setValueAtTime(0.08, now + 0.04);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(ctx.destination);
    clickOsc.connect(clickGain);
    clickGain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.18);
    clickOsc.start(now + 0.04);
    clickOsc.stop(now + 0.1);
  }

  // 3. ESPRESSO EXTRACTION: 9-bar vibration pump + rich liquid crema dripping into porcelain
  public playEspressoPump(durationSec = 1.4) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const mainGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(60, now);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(18, now);
    lfoGain.gain.setValueAtTime(12, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, now);

    mainGain.gain.setValueAtTime(0.001, now);
    mainGain.gain.exponentialRampToValueAtTime(0.11, now + 0.12);
    mainGain.gain.setValueAtTime(0.11, now + durationSec - 0.15);
    mainGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(filter);
    filter.connect(mainGain);
    mainGain.connect(ctx.destination);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + durationSec);
    lfo.stop(now + durationSec);

    if (this.waterPourBuffer) {
      const pourSrc = ctx.createBufferSource();
      pourSrc.buffer = this.waterPourBuffer;
      const pourGain = ctx.createGain();
      pourGain.gain.setValueAtTime(0.001, now + 0.15);
      pourGain.gain.exponentialRampToValueAtTime(0.12, now + 0.35);
      pourGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
      pourSrc.connect(pourGain);
      pourGain.connect(ctx.destination);
      pourSrc.start(now + 0.15);
      pourSrc.stop(now + durationSec);
    }
  }

  // 4. TEA STEEPING & BOTANICAL INFUSION
  public playTeaSteep(durationSec = 1.25) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    if (this.waterPourBuffer) {
      const pourSrc = ctx.createBufferSource();
      pourSrc.buffer = this.waterPourBuffer;
      pourSrc.playbackRate.setValueAtTime(1.15, now);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(780, now);
      bp.Q.setValueAtTime(1.4, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      pourSrc.connect(bp);
      bp.connect(gain);
      gain.connect(ctx.destination);
      pourSrc.start(now);
      pourSrc.stop(now + durationSec);
    }

    this.playCeramicClink(1.32);
  }

  // 5. STEAM WAND & MICROFOAM VORTEX
  public playSteamHiss(durationSec = 1.25) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.steamNoiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2100, now);
    filter.frequency.exponentialRampToValueAtTime(1350, now + durationSec);
    filter.Q.setValueAtTime(1.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.08);
    gain.gain.setValueAtTime(0.11, now + durationSec - 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    source.start(now);
    source.stop(now + durationSec);
  }

  // 6. CRYSTAL ICE CUBES CLINKING
  public playIceClink() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const pitches = [1.15, 1.38, 1.24, 1.52];
    pitches.forEach((p, idx) => {
      window.setTimeout(() => {
        this.playCeramicClink(p);
      }, idx * 75);
    });
  }

  // 7. SYRUP DOUBLE-PUMP SQUIRT / BAMBOO MATCHA WHISK
  public playSyrupOrWhisk(isMatcha = false) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    if (isMatcha) {
      // Stage 1 (~0.24s & 0.42s): Gentle bamboo chashaku scoop tap on chawan rim
      [0.22, 0.44].forEach((offset, idx) => {
        const t0 = now + offset;
        const tapOsc = ctx.createOscillator();
        const tapGain = ctx.createGain();
        tapOsc.type = 'triangle';
        tapOsc.frequency.setValueAtTime(idx === 0 ? 740 : 620, t0);
        tapOsc.frequency.exponentialRampToValueAtTime(290, t0 + 0.045);
        tapGain.gain.setValueAtTime(0.001, t0);
        tapGain.gain.exponentialRampToValueAtTime(0.065, t0 + 0.006);
        tapGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.055);
        tapOsc.connect(tapGain);
        tapGain.connect(ctx.destination);
        tapOsc.start(t0);
        tapOsc.stop(t0 + 0.06);
      });

      // Stage 2 (0.68s - 1.48s): Brisk bamboo chasen M-motion whisking swishes in stoneware chawan
      if (this.waterPourBuffer) {
        [0.68, 0.86, 1.04, 1.22, 1.38].forEach((offset, idx) => {
          const t0 = now + offset;
          const whiskSrc = ctx.createBufferSource();
          whiskSrc.buffer = this.waterPourBuffer;
          whiskSrc.playbackRate.setValueAtTime(1.85 + (idx % 2) * 0.24, t0);
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(1450 + (idx % 2) * 280, t0);
          bp.Q.setValueAtTime(1.8, t0);
          const whiskGain = ctx.createGain();
          whiskGain.gain.setValueAtTime(0.001, t0);
          whiskGain.gain.exponentialRampToValueAtTime(0.11, t0 + 0.035);
          whiskGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
          whiskSrc.connect(bp);
          bp.connect(whiskGain);
          whiskGain.connect(ctx.destination);
          whiskSrc.start(t0);
          whiskSrc.stop(t0 + 0.18);
        });

        // Stage 3 (1.68s - 2.25s): Smooth emerald matcha pour stream from katakuchi spout into cup
        const pourStart = now + 1.68;
        const pourSrc = ctx.createBufferSource();
        pourSrc.buffer = this.waterPourBuffer;
        pourSrc.playbackRate.setValueAtTime(1.18, pourStart);
        const lp = ctx.createBiquadFilter();
        lp.type = 'bandpass';
        lp.frequency.setValueAtTime(920, pourStart);
        lp.frequency.exponentialRampToValueAtTime(1240, pourStart + 0.52);
        lp.Q.setValueAtTime(1.4, pourStart);
        const pourGain = ctx.createGain();
        pourGain.gain.setValueAtTime(0.001, pourStart);
        pourGain.gain.exponentialRampToValueAtTime(0.15, pourStart + 0.08);
        pourGain.gain.exponentialRampToValueAtTime(0.001, pourStart + 0.56);
        pourSrc.connect(lp);
        lp.connect(pourGain);
        pourGain.connect(ctx.destination);
        pourSrc.start(pourStart);
        pourSrc.stop(pourStart + 0.58);
      }
    } else {
      // Two crisp mechanical nozzle pump clicks + viscous glossy liquid squirt pulses
      [0.18, 0.54].forEach((offset, idx) => {
        const t0 = now + offset;
        const clickOsc = ctx.createOscillator();
        const clickGain = ctx.createGain();
        clickOsc.type = 'triangle';
        clickOsc.frequency.setValueAtTime(idx === 0 ? 520 : 560, t0);
        clickOsc.frequency.exponentialRampToValueAtTime(210, t0 + 0.055);
        clickGain.gain.setValueAtTime(0.001, t0);
        clickGain.gain.exponentialRampToValueAtTime(0.09, t0 + 0.008);
        clickGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.065);
        clickOsc.connect(clickGain);
        clickGain.connect(ctx.destination);
        clickOsc.start(t0);
        clickOsc.stop(t0 + 0.07);

        if (this.waterPourBuffer) {
          const squirtSrc = ctx.createBufferSource();
          squirtSrc.buffer = this.waterPourBuffer;
          squirtSrc.playbackRate.setValueAtTime(1.35 + idx * 0.08, t0 + 0.02);
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(1080, t0 + 0.02);
          bp.frequency.exponentialRampToValueAtTime(640, t0 + 0.24);
          bp.Q.setValueAtTime(2.2, t0 + 0.02);
          const squirtGain = ctx.createGain();
          squirtGain.gain.setValueAtTime(0.001, t0 + 0.02);
          squirtGain.gain.exponentialRampToValueAtTime(0.11, t0 + 0.06);
          squirtGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
          squirtSrc.connect(bp);
          bp.connect(squirtGain);
          squirtGain.connect(ctx.destination);
          squirtSrc.start(t0 + 0.02);
          squirtSrc.stop(t0 + 0.28);
        }
      });
    }
  }

  // Crisp ceramic mug clink
  public playCeramicClink(pitchShift = 1.0) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(1420 * pitchShift, now);
    osc2.frequency.setValueAtTime(2180 * pitchShift, now);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.15);
    osc2.stop(now + 0.15);
  }

  // Customer Doorbell / Order Arrival Chime
  public playCustomerBell() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.001, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.09, now + i * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.48);
    });
  }

  // Gentle Hanging Brass Shopkeeper Doorbell Chime when a customer swings open the glass entrance door
  public playDoorChime() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const chimes = [
      { freq: 1318.51, delay: 0, peak: 0.055, decay: 0.55 },
      { freq: 1567.98, delay: 0.09, peak: 0.05, decay: 0.65 },
      { freq: 2637.02, delay: 0.09, peak: 0.018, decay: 0.35 },
    ];
    chimes.forEach(({ freq, delay, peak, decay }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.exponentialRampToValueAtTime(peak, now + delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + decay);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + decay + 0.04);
    });
  }

  // Warm brass cash register chime
  public playCashRegister() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [1046.5, 1318.5, 1567.98, 2093.0];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);

      gain.gain.setValueAtTime(0.001, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.13, now + idx * 0.065 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.38);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.4);
    });
  }

  // Vinyl needle drop / lift tactile pop
  public playVinylNeedleDrop(engaged: boolean) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(engaged ? 240 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(engaged ? 95 : 640, now + 0.09);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  // Gentle wooden/ceramic error thud when a serve is blocked or step is out-of-order
  public playErrorThud() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(160, now);
    osc1.frequency.exponentialRampToValueAtTime(72, now + 0.19);
    osc2.frequency.setValueAtTime(115, now + 0.06);
    osc2.frequency.exponentialRampToValueAtTime(58, now + 0.22);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now + 0.06);
    osc1.stop(now + 0.24);
    osc2.stop(now + 0.25);
  }

  // GRANULAR SYNTHESIS WEATHER TEXTURE ENGINE + ENVIRONMENTAL AMBIENCE CONTROLLER
  // Spawns overlapping Hann-windowed micro-grains:
  // - 'rainy' mode: rhythmic rain drops on the garage pergola roof, skylight patter, and gutter drips
  // - 'morning' / 'golden' ('sunny') modes: distant garden birdsong & harmonic pentatonic wind chimes
  public setRainAmbience(enabled: boolean, weather: WeatherMode = 'morning') {
    this.currentWeather = weather;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const shouldPlayRainLoop = enabled && isRainyWeather(weather);

    // 1. Handle Continuous Skylight Rain Bed
    if (!shouldPlayRainLoop) {
      if (this.rainSource) {
        try {
          this.rainSource.stop();
        } catch {
          // ignore
        }
        this.rainSource = null;
      }
    } else if (!this.rainSource && this.rainLoopBuffer) {
      const source = ctx.createBufferSource();
      source.buffer = this.rainLoopBuffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(980, ctx.currentTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(this.isMuted ? 0 : 0.055 * this.ambienceVolume, ctx.currentTime);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      this.rainSource = source;
      this.rainGain = gain;
    }

    // 2. Handle Cozy Cafe Chatter Bed
    if (enabled && !this.ambienceSource && this.cafeMurmurBuffer) {
      const ambSrc = ctx.createBufferSource();
      ambSrc.buffer = this.cafeMurmurBuffer;
      ambSrc.loop = true;

      const ambFilter = ctx.createBiquadFilter();
      ambFilter.type = 'bandpass';
      ambFilter.frequency.setValueAtTime(420, ctx.currentTime);
      ambFilter.Q.setValueAtTime(0.9, ctx.currentTime);

      const ambGain = ctx.createGain();
      ambGain.gain.setValueAtTime(this.isMuted ? 0 : 0.038 * this.ambienceVolume, ctx.currentTime);

      ambSrc.connect(ambFilter);
      ambFilter.connect(ambGain);
      ambGain.connect(ctx.destination);
      ambSrc.start();

      this.ambienceSource = ambSrc;
      this.ambienceGain = ambGain;
    }

    // 3. Start or stop the Real-Time Granular Synthesis Weather Layer
    if (enabled) {
      this.startGranularWeatherScheduler();
    } else {
      this.stopGranularWeatherScheduler();
    }
  }

  private startGranularWeatherScheduler() {
    if (this.granularActive) return;
    this.granularActive = true;

    const scheduleNextGrain = () => {
      if (!this.granularActive) return;
      const params = computeGranularWeatherParams(this.currentWeather, this.granularStepIndex++);
      if (!this.isMuted) {
        this.triggerWeatherGrain(params);
      }
      this.granularTimer = window.setTimeout(scheduleNextGrain, params.intervalMs);
    };

    scheduleNextGrain();
  }

  private stopGranularWeatherScheduler() {
    this.granularActive = false;
    if (this.granularTimer !== null) {
      window.clearTimeout(this.granularTimer);
      this.granularTimer = null;
    }
  }

  // Synthesizes a single Hann-windowed acoustic grain with stereo panning & resonant filtering
  private triggerWeatherGrain(params: GranularWeatherParams) {
    const ctx = this.ensureContext();
    if (!ctx || this.isMuted) return;

    if (!this.granularMasterGain) {
      this.granularMasterGain = ctx.createGain();
      this.granularMasterGain.gain.setValueAtTime(
        this.isMuted ? 0 : 1.1 * this.ambienceVolume,
        ctx.currentTime
      );
      this.granularMasterGain.connect(ctx.destination);
    }

    const now = ctx.currentTime;
    const dur = params.durationSec;

    // Create stereo placement node if supported
    const panner =
      typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(params.pan, now);
    }

    const filter = ctx.createBiquadFilter();
    filter.type =
      params.grainType === 'roof_raindrop'
        ? 'bandpass'
        : params.grainType === 'wind_chime'
        ? 'highpass'
        : 'bandpass';
    filter.frequency.setValueAtTime(params.filterFreqHz, now);
    filter.Q.setValueAtTime(params.filterQ, now);

    // Hann-like grain envelope (smooth attack -> peak -> smooth release, zero clicks)
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0002, now);
    env.gain.linearRampToValueAtTime(params.gain, now + dur * 0.28);
    env.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    if (panner) {
      filter.connect(env);
      env.connect(panner);
      panner.connect(this.granularMasterGain);
    } else {
      filter.connect(env);
      env.connect(this.granularMasterGain);
    }

    if (
      (params.grainType === 'roof_raindrop' || params.grainType === 'skylight_patter') &&
      this.roofDropGrainBuffer
    ) {
      // Granular buffer playback combined with pitched wooden/roof modal impulse
      const bufSrc = ctx.createBufferSource();
      bufSrc.buffer = this.roofDropGrainBuffer;
      const rate = Math.max(0.5, Math.min(2.4, params.carrierFreqHz / 440));
      bufSrc.playbackRate.setValueAtTime(rate, now);
      bufSrc.connect(filter);
      bufSrc.start(now);
      bufSrc.stop(now + dur);
    } else if (params.grainType === 'wind_chime' && this.chimeShimmerGrainBuffer) {
      // Harmonic pentatonic wind-chime grain
      const bufSrc = ctx.createBufferSource();
      bufSrc.buffer = this.chimeShimmerGrainBuffer;
      const rate = params.carrierFreqHz / 1046.5;
      bufSrc.playbackRate.setValueAtTime(rate, now);
      bufSrc.connect(filter);
      bufSrc.start(now);
      bufSrc.stop(now + dur);

      const chimeOsc = ctx.createOscillator();
      chimeOsc.type = 'sine';
      chimeOsc.frequency.setValueAtTime(params.carrierFreqHz, now);
      chimeOsc.frequency.exponentialRampToValueAtTime(
        params.carrierFreqHz * params.pitchEndRatio,
        now + dur
      );
      chimeOsc.connect(filter);
      chimeOsc.start(now);
      chimeOsc.stop(now + dur);
    } else {
      // Distant birdsong syrinx FM grain or resonant gutter water droplet grain
      const osc = ctx.createOscillator();
      osc.type = params.grainType === 'distant_bird' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(params.carrierFreqHz, now);
      osc.frequency.exponentialRampToValueAtTime(
        params.carrierFreqHz * params.pitchEndRatio,
        now + dur * 0.72
      );
      if (params.grainType === 'distant_bird') {
        osc.frequency.exponentialRampToValueAtTime(params.carrierFreqHz * 0.96, now + dur);
      }
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + dur);
    }
  }

  // Built-in Internal Vinyl Music Synthesizer (100% Offline & Synced to Selected Spotify Track/RPM)
  public setLofiSynthActive(active: boolean) {
    if (!active) {
      if (this.lofiInterval !== null) {
        window.clearInterval(this.lofiInterval);
        this.lofiInterval = null;
      }
      return;
    }

    if (this.lofiInterval !== null) return;
    this.playNextLofiChord();
    const stepMs = this.activeRpm === 45 ? 2450 : 3100;
    this.lofiInterval = window.setInterval(() => {
      this.playNextLofiChord();
    }, stepMs);
  }

  private playNextLofiChord() {
    if (this.isMuted || this.isSpotifyDucking) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Distinct chord voicings based on the selected Spotify Vinyl Track Preset
    const morningChords = [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
    ];
    const rainyJazzChords = [
      [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
      [196.0, 246.94, 293.66, 349.23, 440.0], // G13
      [130.81, 164.81, 196.0, 246.94, 293.66], // Cmaj9
      [220.0, 261.63, 329.63, 392.0, 493.88], // Am9
    ];
    const goldenAcousticChords = [
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [146.83, 185.0, 220.0, 293.66], // Dadd9
    ];

    const bank =
      this.activePresetId === 'rainy-espresso-jazz'
        ? rainyJazzChords
        : this.activePresetId === 'golden-hour-acoustic'
        ? goldenAcousticChords
        : morningChords;

    const pitchScale = this.activeRpm === 45 ? 1.06 : 1.0;
    const chord = bank[this.chordIndex % bank.length];
    this.chordIndex++;

    const now = ctx.currentTime;
    chord.forEach((rawFreq, i) => {
      const freq = rawFreq * pitchScale;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = this.activePresetId === 'golden-hour-acoustic' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(
        this.activePresetId === 'golden-hour-acoustic' ? 920 : 680,
        now
      );

      gain.gain.setValueAtTime(0.0001, now + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.024, now + i * 0.045 + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + i * 0.045);
      osc.stop(now + 2.9);
    });
  }

  // Phase 2: Crisp tactile paper-pin SFX when clicking a hanging 3D order ticket
  public playPaperPin() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Short crisp paper rustle burst + bright pin tap
    if (this.steamNoiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.steamNoiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2400, now);
      hp.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      src.connect(hp).connect(g).connect(ctx.destination);
      src.start(now, Math.random() * 0.3, 0.1);
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.065);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  // Phase 4: Golden fast-service tip chime
  public playSpeedTipChime() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1174.66, 1567.98].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.09, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  // Phase 4: Soft disappointed sigh / descending bell-thud when a customer walks out
  public playOrderExpired() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [440, 349.23, 277.18];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.11;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.9, t0 + 0.22);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.095, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  // Crisp POS ticket chime when barista accepts a waiting customer's order
  public playOrderAcceptedChime() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [783.99, 1046.5]; // G5 -> C6 warm POS confirm
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.09, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  // Subtle glass jar clink + cookie rattle for taps 1-6, and sparkling harmonic chord on tap 7!
  public playCookieJarClink(tapCount: number) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const clamped = Math.max(1, Math.min(7, tapCount));

    // Glass jar ping (subtle ascending pitch per cookie removed)
    const glassOsc = ctx.createOscillator();
    const glassGain = ctx.createGain();
    glassOsc.type = 'sine';
    const baseFreq = 1650 + clamped * 115;
    glassOsc.frequency.setValueAtTime(baseFreq, now);
    glassOsc.frequency.exponentialRampToValueAtTime(baseFreq * 1.04, now + 0.09);
    glassGain.gain.setValueAtTime(0.001, now);
    glassGain.gain.linearRampToValueAtTime(0.085, now + 0.008);
    glassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    glassOsc.connect(glassGain).connect(ctx.destination);
    glassOsc.start(now);
    glassOsc.stop(now + 0.15);

    // Soft cookie crunch/rattle burst
    if (this.beanCrunchBuffer) {
      const crunch = ctx.createBufferSource();
      crunch.buffer = this.beanCrunchBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1900, now);
      bp.Q.value = 1.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.07, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      crunch.connect(bp).connect(g).connect(ctx.destination);
      crunch.start(now, Math.random() * 0.4, 0.1);
    }

    // 7th tap: celebratory golden chime arpeggio
    if (clamped >= 7) {
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t0 = now + 0.06 + i * 0.055;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.11, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
        osc.connect(g).connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.48);
      });
    }
  }

  // Phase 6: Hybrid Local Audio Loader for Champy the Cafe Cat (100% offline-safe)
  public async preloadChampyAudio(): Promise<void> {
    if (this.champyLoaded || !this.ctx || typeof fetch === 'undefined') return;
    this.champyLoaded = true;
    const base =
      (typeof import.meta !== 'undefined' &&
        (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL) ||
      '/';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    const purrUrl = `${normalizedBase}assets/aistudio/catpurr_c52b8326.wav`;
    const greetUrls = [
      `${normalizedBase}assets/aistudio/meow1_1d7bd0df.wav`,
      `${normalizedBase}assets/aistudio/meow2_445b0e23.wav`,
      `${normalizedBase}assets/aistudio/meow4_007510c4.wav`,
      `${normalizedBase}assets/aistudio/meow8_3c301d51.wav`,
      `${normalizedBase}assets/aistudio/meow9_7fdd1ebb.wav`,
    ];
    const chirpUrls = [
      `${normalizedBase}assets/aistudio/meow3_780c1570.wav`,
      `${normalizedBase}assets/aistudio/meow5_445b0e23.wav`,
      `${normalizedBase}assets/aistudio/meow6_70d1c317.wav`,
      `${normalizedBase}assets/aistudio/meow7_780c1570.wav`,
    ];

    const decodeUrl = async (url: string): Promise<AudioBuffer | null> => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        if (!this.ctx) return null;
        return await this.ctx.decodeAudioData(arr);
      } catch {
        return null;
      }
    };

    const [purrBuf, greetBufs, chirpBufs] = await Promise.all([
      decodeUrl(purrUrl),
      Promise.all(greetUrls.map(decodeUrl)),
      Promise.all(chirpUrls.map(decodeUrl)),
    ]);

    if (purrBuf) this.champyPurrBuffer = purrBuf;
    this.champyGreetBuffers = greetBufs.filter((b): b is AudioBuffer => b !== null);
    this.champyChirpBuffers = chirpBufs.filter((b): b is AudioBuffer => b !== null);
  }

  public playChampyPurr(durationSec = 2.8): void {
    if (this.isMuted) return;
    const nowMs = Date.now();
    if (nowMs - this.lastChampyPurrMs < 1100) return;
    this.lastChampyPurrMs = nowMs;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const buf = this.champyPurrBuffer;
    if (buf) {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buf;
      src.loop = true;
      const now = ctx.currentTime;
      const safeOffset =
        buf.duration > durationSec + 0.5
          ? Math.random() * (buf.duration - durationSec - 0.3)
          : 0;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.42, now + 0.22);
      gain.gain.setValueAtTime(0.42, now + Math.max(0.35, durationSec - 0.4));
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
      src.connect(gain).connect(ctx.destination);
      src.start(now, safeOffset);
      src.stop(now + durationSec + 0.05);
      return;
    }

    this.playProceduralCatPurr(ctx, durationSec);
  }

  public playChampyMeow(kind: 'greet' | 'chirp' = 'greet'): void {
    if (this.isMuted) return;
    const nowMs = Date.now();
    if (nowMs - this.lastChampyMeowMs < 750) return;
    this.lastChampyMeowMs = nowMs;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const pool =
      kind === 'chirp'
        ? this.champyChirpBuffers.length > 0
          ? this.champyChirpBuffers
          : this.champyGreetBuffers
        : this.champyGreetBuffers.length > 0
        ? this.champyGreetBuffers
        : this.champyChirpBuffers;

    if (pool.length > 0) {
      let idx = Math.floor(Math.random() * pool.length);
      const lastIdx = kind === 'chirp' ? this.lastChirpIdx : this.lastGreetIdx;
      if (pool.length > 1 && idx === lastIdx) {
        idx = (idx + 1) % pool.length;
      }
      if (kind === 'chirp') this.lastChirpIdx = idx;
      else this.lastGreetIdx = idx;

      const buf = pool[idx];
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buf;
      src.playbackRate.value = 0.96 + Math.random() * 0.08;
      gain.gain.value = 0.32;
      src.connect(gain).connect(ctx.destination);
      src.start();
      return;
    }

    this.playProceduralCatMeow(ctx, kind);
  }

  private playProceduralCatPurr(ctx: AudioContext, durationSec: number): void {
    const now = ctx.currentTime;
    const carrier = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    const master = ctx.createGain();

    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(52, now);
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(26, now);
    lfoGain.gain.setValueAtTime(0.14, now);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(190, now);
    lp.Q.value = 1.8;

    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(0.22, now + 0.22);
    master.gain.setValueAtTime(0.22, now + Math.max(0.3, durationSec - 0.35));
    master.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    lfo.connect(lfoGain).connect(master.gain);
    carrier.connect(lp).connect(master).connect(ctx.destination);

    carrier.start(now);
    lfo.start(now);
    carrier.stop(now + durationSec + 0.05);
    lfo.stop(now + durationSec + 0.05);
  }

  private playProceduralCatMeow(ctx: AudioContext, kind: 'greet' | 'chirp'): void {
    const now = ctx.currentTime;
    const dur = kind === 'chirp' ? 0.32 : 0.56;
    const osc = ctx.createOscillator();
    const formant = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    if (kind === 'chirp') {
      osc.frequency.setValueAtTime(410, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + dur * 0.88);
    } else {
      osc.frequency.setValueAtTime(490, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + dur * 0.38);
      osc.frequency.exponentialRampToValueAtTime(420, now + dur);
    }

    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(1250, now);
    formant.Q.value = 3.2;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(formant).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  // Phase 5: Pressurized Upside-Down Glass/Mug Rinser Water Jet Spray
  public playGlassRinserSpray(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Soft ceramic rim click onto star actuator
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(1450, now);
    clickOsc.frequency.exponentialRampToValueAtTime(520, now + 0.045);
    clickGain.gain.setValueAtTime(0.08, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    clickOsc.connect(clickGain).connect(ctx.destination);
    clickOsc.start(now);
    clickOsc.stop(now + 0.055);

    // 2. Pressurized high-velocity upward water jet hiss (bandpassed white noise)
    const sampleCount = Math.floor(ctx.sampleRate * 0.48);
    const noiseBuf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (0.7 + 0.3 * Math.sin(i * 0.08));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;

    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2800, now + 0.04);
    hp.frequency.exponentialRampToValueAtTime(4200, now + 0.24);
    hp.frequency.exponentialRampToValueAtTime(2200, now + 0.46);
    hp.Q.value = 1.6;

    const jetGain = ctx.createGain();
    jetGain.gain.setValueAtTime(0.001, now + 0.03);
    jetGain.gain.linearRampToValueAtTime(0.16, now + 0.08);
    jetGain.gain.setValueAtTime(0.14, now + 0.34);
    jetGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    noise.connect(hp).connect(jetGain).connect(ctx.destination);
    noise.start(now + 0.03);
    noise.stop(now + 0.5);
  }

  // Phase 5: Disposable Takeout Cup Trash Chute Toss & Stainless Flap Clack
  public playTrashDrop(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Hollow paper cup thump
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(230, now + 0.12);
    thump.frequency.exponentialRampToValueAtTime(92, now + 0.24);
    thumpGain.gain.setValueAtTime(0.001, now + 0.1);
    thumpGain.gain.linearRampToValueAtTime(0.13, now + 0.13);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    thump.connect(thumpGain).connect(ctx.destination);
    thump.start(now + 0.1);
    thump.stop(now + 0.28);

    // 2. Brushed stainless swing flap returning shut
    const flap = ctx.createOscillator();
    const flapGain = ctx.createGain();
    flap.type = 'triangle';
    flap.frequency.setValueAtTime(640, now + 0.28);
    flap.frequency.exponentialRampToValueAtTime(310, now + 0.36);
    flapGain.gain.setValueAtTime(0.001, now + 0.27);
    flapGain.gain.linearRampToValueAtTime(0.07, now + 0.29);
    flapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    flap.connect(flapGain).connect(ctx.destination);
    flap.start(now + 0.27);
    flap.stop(now + 0.4);
  }

  // Phase 6: Crisp Bakery Pastry-Tong & Mini Plate / Kraft Bag Chime
  public playPastryTong(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.09, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  // Phase 7: Subtle Delivery Scooter Arrive / Depart Engine Purr
  public playScooterPurr(mode: 'arrive' | 'depart' = 'arrive'): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = mode === 'arrive' ? 0.65 : 0.72;

    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    if (mode === 'arrive') {
      osc.frequency.setValueAtTime(112, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + dur);
    } else {
      osc.frequency.setValueAtTime(64, now);
      osc.frequency.exponentialRampToValueAtTime(132, now + dur);
    }
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(280, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(lp).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  // Phase 1.3: Gentle ceramic slide + glass showcase tuck when returning a plated pastry
  public playPastryReturn(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [1046.5, 783.99]; // Descending gentle ceramic tuck
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.92, t0 + 0.14);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.075, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.17);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.18);
    });
  }

  // Phase 3.1: Brief 350ms vintage analog FM radio tuning static + dial click
  public playRadioStatic(durationSec = 0.35): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Tactile brass dial notch click
    const click = ctx.createOscillator();
    const clickGain = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1600, now);
    click.frequency.exponentialRampToValueAtTime(420, now + 0.032);
    clickGain.gain.setValueAtTime(0.075, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    click.connect(clickGain).connect(ctx.destination);
    click.start(now);
    click.stop(now + 0.04);

    // 2. Band-swept FM tuning hiss
    const len = Math.max(1024, Math.floor(ctx.sampleRate * durationSec));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.65;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(3400, now + durationSec * 0.55);
    bp.frequency.exponentialRampToValueAtTime(1850, now + durationSec);
    bp.Q.value = 2.4;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.095, now + 0.04);
    g.gain.setValueAtTime(0.085, now + Math.max(0.06, durationSec - 0.08));
    g.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + durationSec + 0.02);
  }

  // Phase 5.3: Soft wooden brush bristle stroke synced to drag speed
  public playCatBrushStroke(speed = 1.0): void {
    if (this.isMuted) return;
    const nowMs = Date.now();
    if (nowMs - this.lastBrushSfxMs < 140) return;
    this.lastBrushSfxMs = nowMs;
    const ctx = this.ensureContext();
    if (!ctx || !this.steamNoiseBuffer) return;

    const now = ctx.currentTime;
    const clampedSpeed = Math.max(0.5, Math.min(2.2, speed));
    const src = ctx.createBufferSource();
    src.buffer = this.steamNoiseBuffer;
    src.playbackRate.setValueAtTime(0.85 + clampedSpeed * 0.35, now);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400 + clampedSpeed * 650, now);
    bp.Q.value = 1.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.06 * Math.min(1.3, clampedSpeed), now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    src.connect(bp).connect(gain).connect(ctx.destination);
    src.start(now, Math.random() * 0.4, 0.17);
  }

  // Phase 5.3: Playful crispy fish biscuit treat crunch
  public playCatTreatCrunch(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.16, 0.32].forEach((offset, idx) => {
      if (this.beanCrunchBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.beanCrunchBuffer;
        src.playbackRate.setValueAtTime(1.35 + idx * 0.12, now + offset);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2150, now + offset);
        bp.Q.value = 1.8;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(0.11, now + offset + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);
        src.connect(bp).connect(g).connect(ctx.destination);
        src.start(now + offset, idx * 0.12, 0.12);
      }
    });
  }

  // Phase 3.4: Warm amber celesta chime when secret cat Tisay wanders into the cafe!
  public playSecretCatChime(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1318.51, 1567.98];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.075;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.1, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.65);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.68);
    });
  }

  // Market & Inventory Beta: Scenery-specific procedural checkout sound cues (all 9 sceneries)
  public playMarketCheckout(profile: string): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const melodyMap: Record<string, { type: OscillatorType; notes: number[]; step: number }> = {
      bodega_bell: { type: 'triangle', notes: [784, 1046.5], step: 0.09 },
      palengke_chime: { type: 'sine', notes: [587.3, 739.9, 880, 1174.6], step: 0.07 },
      highland_chime: { type: 'sine', notes: [523.25, 659.25, 987.77], step: 0.085 },
      konbini_jingle: { type: 'triangle', notes: [740, 587.3, 440, 587.3, 659.25, 880], step: 0.09 },
      feira_groove: { type: 'triangle', notes: [440, 554.37, 659.25, 880], step: 0.07 },
      synth_confirm: { type: 'sawtooth', notes: [523.25, 784, 1318.5], step: 0.065 },
      parisian_bell: { type: 'sine', notes: [659.25, 784, 1046.5, 1318.5], step: 0.08 },
      alpine_cowbell: { type: 'triangle', notes: [523.25, 659.25, 587.3], step: 0.1 },
      everest_radio: { type: 'square', notes: [1200, 1520, 1200], step: 0.06 },
    };
    const spec = melodyMap[profile] || melodyMap.bodega_bell;
    spec.notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = spec.type;
      const t0 = now + idx * spec.step;
      osc.frequency.setValueAtTime(freq, t0);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(spec.type === 'sawtooth' || spec.type === 'square' ? 1850 : 3400, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(spec.type === 'square' ? 0.055 : 0.1, t0 + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.28);
    });
  }

  // Soft muted double-tap when a barista station is blocked by 0 stock in Beta Mode
  public playEmptyStockClick(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.09].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(i === 0 ? 220 : 168, now + offset);
      osc.frequency.exponentialRampToValueAtTime(110, now + offset + 0.07);
      gain.gain.setValueAtTime(0.11, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.085);
    });
  }

  // Wooden supply crate arrival thud + gentle doorbell chime
  public playCrateDrop(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const thud = ctx.createOscillator();
    const tg = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(135, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    tg.gain.setValueAtTime(0.2, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    thud.connect(tg).connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.17);

    [659.25, 880].forEach((freq, idx) => {
      const bell = ctx.createOscillator();
      const bg = ctx.createGain();
      bell.type = 'sine';
      const t0 = now + 0.1 + idx * 0.11;
      bell.frequency.setValueAtTime(freq, t0);
      bg.gain.setValueAtTime(0.001, t0);
      bg.gain.linearRampToValueAtTime(0.09, t0 + 0.015);
      bg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
      bell.connect(bg).connect(ctx.destination);
      bell.start(t0);
      bell.stop(t0 + 0.36);
    });
  }

  // Crisp crate unpack & station restock confirmation sound
  public playCrateUnpack(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.09, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    });
  }

  // Tactile cascade of whole roasted coffee beans pouring into the glass grinder hopper (~0.85s)
  public playBeanPour(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Subtle glass hopper lid lift click at t = 0
    const lidOsc = ctx.createOscillator();
    const lidGain = ctx.createGain();
    lidOsc.type = 'triangle';
    lidOsc.frequency.setValueAtTime(640, now);
    lidOsc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    lidGain.gain.setValueAtTime(0.06, now);
    lidGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    lidOsc.connect(lidGain).connect(ctx.destination);
    lidOsc.start(now);
    lidOsc.stop(now + 0.06);

    // 2. Rapid stochastic roasted-bean clatter bursts against glass funnel (t = 0.12s..0.72s)
    for (let i = 0; i < 18; i++) {
      const t0 = now + 0.12 + i * 0.032 + ((i * 19) % 7) * 0.0025;
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'square';
      const baseFreq = 920 + ((i * 173) % 680);
      osc.frequency.setValueAtTime(baseFreq, t0);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, t0 + 0.024);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650 + ((i * 97) % 700), t0);
      bp.Q.setValueAtTime(2.6, t0);
      const peak = 0.028 + (i < 12 ? 0.018 : 0.008);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.028);
      osc.connect(bp).connect(g).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.032);
    }

    // 3. Soft lid close snap at t = 0.78s
    const closeOsc = ctx.createOscillator();
    const closeGain = ctx.createGain();
    closeOsc.type = 'sine';
    closeOsc.frequency.setValueAtTime(420, now + 0.78);
    closeOsc.frequency.exponentialRampToValueAtTime(190, now + 0.84);
    closeGain.gain.setValueAtTime(0.065, now + 0.78);
    closeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    closeOsc.connect(closeGain).connect(ctx.destination);
    closeOsc.start(now + 0.78);
    closeOsc.stop(now + 0.86);
  }

  // Warm walnut counter set-down thud + subtle brass receiving shelf chime
  public playSideShelfDrop(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const thud = ctx.createOscillator();
    const tg = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(155, now);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.12);
    tg.gain.setValueAtTime(0.18, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    thud.connect(tg).connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.15);

    [783.99, 1046.5].forEach((freq, idx) => {
      const bell = ctx.createOscillator();
      const bg = ctx.createGain();
      bell.type = 'sine';
      const t0 = now + 0.08 + idx * 0.095;
      bell.frequency.setValueAtTime(freq, t0);
      bg.gain.setValueAtTime(0.001, t0);
      bg.gain.linearRampToValueAtTime(0.085, t0 + 0.012);
      bg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
      bell.connect(bg).connect(ctx.destination);
      bell.start(t0);
      bell.stop(t0 + 0.32);
    });
  }
}

export const soundEngine = new SoundEngine();
