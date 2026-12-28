import type { SoundPayload, WeatherType } from '../sim/types';

export interface CameraFocus {
  tileX: number;
  tileY: number;
  zoom: number;
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private sfxVolume = 0.75;
  private ambientVolume = 0.45;

  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;
  private lastCricketMs = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyAmbientGain(0);
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
  }

  public setAmbientVolume(vol: number): void {
    this.ambientVolume = Math.max(0, Math.min(1, vol));
  }

  public unlock(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.ensureAmbientGraph();
  }

  private ensureAmbientGraph(): void {
    if (!this.ctx || this.ambientSource) return;

    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    // Soft brown/pink noise
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.5;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();

    this.ambientSource = src;
    this.ambientFilter = filter;
    this.ambientGain = gain;
  }

  public updateAmbient(isNight: boolean, weather: WeatherType): void {
    if (!this.ctx || this.ctx.state !== 'running' || !this.ambientFilter || !this.ambientGain) {
      return;
    }
    if (this.muted || this.ambientVolume <= 0.01) {
      this.applyAmbientGain(0);
      return;
    }

    let targetGain = 0.03;
    let targetFreq = 350;

    if (weather === 'HEAVY_STORM' || weather === 'BLIZZARD') {
      targetGain = 0.16;
      targetFreq = weather === 'HEAVY_STORM' ? 950 : 620;
    } else if (weather === 'LIGHT_RAIN' || weather === 'GALE') {
      targetGain = 0.09;
      targetFreq = 720;
    } else if (weather === 'LIGHT_SNOW') {
      targetGain = 0.04;
      targetFreq = 300;
    } else if (isNight) {
      targetGain = 0.015;
      targetFreq = 260;
      const nowMs = performance.now();
      if (nowMs - this.lastCricketMs > 2600) {
        this.lastCricketMs = nowMs;
        this.playCricketPulse();
      }
    }

    this.ambientFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.25);
    this.applyAmbientGain(targetGain * this.ambientVolume);
  }

  private applyAmbientGain(val: number): void {
    if (!this.ctx || !this.ambientGain) return;
    this.ambientGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.2);
  }

  private playCricketPulse(): void {
    if (!this.ctx || this.muted || this.ambientVolume <= 0.01) return;
    const gain = 0.025 * this.ambientVolume;
    this.tone(3600, 3850, 0.04, 'sine', gain);
    setTimeout(() => this.tone(3600, 3850, 0.04, 'sine', gain), 65);
  }

  public play(payload: SoundPayload, cameraFocus?: CameraFocus): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    let spatialAtten = 1.0;
    if (
      cameraFocus &&
      payload.tileX !== undefined &&
      payload.tileY !== undefined
    ) {
      const dist = Math.hypot(payload.tileX - cameraFocus.tileX, payload.tileY - cameraFocus.tileY);
      const zoomFactor = Math.min(1.2, Math.max(0.5, cameraFocus.zoom / 2));
      spatialAtten = (1 / (1 + dist * 0.08)) * zoomFactor;
    }

    const vol = this.sfxVolume * Math.min(1, spatialAtten);
    if (vol < 0.02) return;

    switch (payload.event) {
      case 'chop':
        this.tone(180, 90, 0.08, 'triangle', 0.12 * vol);
        break;
      case 'mine':
        this.tone(520, 320, 0.09, 'square', 0.08 * vol);
        break;
      case 'build':
        this.tone(240, 140, 0.07, 'square', 0.09 * vol);
        break;
      case 'cook':
        this.tone(330, 440, 0.1, 'sine', 0.1 * vol);
        break;
      case 'coin':
        this.tone(660, 880, 0.08, 'triangle', 0.1 * this.sfxVolume);
        setTimeout(() => this.tone(880, 1174, 0.1, 'triangle', 0.1 * this.sfxVolume), 70);
        break;
      case 'recruit':
        this.tone(440, 554, 0.1, 'triangle', 0.1 * this.sfxVolume);
        setTimeout(() => this.tone(554, 659, 0.12, 'triangle', 0.1 * this.sfxVolume), 90);
        break;
      case 'tier_up':
        this.tone(523, 659, 0.1, 'triangle', 0.12 * this.sfxVolume);
        setTimeout(() => this.tone(659, 784, 0.1, 'triangle', 0.12 * this.sfxVolume), 90);
        setTimeout(() => this.tone(784, 1046, 0.16, 'triangle', 0.14 * this.sfxVolume), 180);
        break;
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    gainVal: number
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec);
  }

  public destroy(): void {
    try {
      this.ambientSource?.stop();
    } catch {
      // ignore if already stopped
    }
    this.ambientSource = null;
    void this.ctx?.close();
    this.ctx = null;
  }
}
