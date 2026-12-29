const assert = require('node:assert');
const test = require('node:test');
const load = require('./load');

// Records the sounds that would be played instead of playing them.
function open({ active = true } = {}) {
  const sounds = [];
  const timers = [];
  let context;
  const param = () => ({
    setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime(value) { this.target = value; },
  });
  class Node {
    constructor(_, options = {}) {
      Object.assign(this, { options, gain: param(), detune: param(), frequency: param() });
    }

    connect(target) { return target; }

    disconnect() { this.disconnected = true; }

    start(at) { sounds.push({ at, pitch: this.options.frequency, noise: Boolean(this.options.buffer) }); }

    stop() {}
  }
  class AudioContext {
    constructor() { Object.assign(this, { currentTime: 0, sampleRate: 100, destination: new Node() }); context = this; }

    resume() {}

    createPeriodicWave() { return {}; }
  }
  const nodes = ['GainNode', 'DelayNode', 'OscillatorNode', 'WaveShaperNode', 'BiquadFilterNode', 'AudioBufferSourceNode'];
  const { synth } = load(['engine/synth.js'], ['synth'], {
    ...Object.fromEntries(nodes.map((name) => [name, Node])),
    AudioContext,
    AudioBuffer: class { getChannelData() { return new Float32Array(25); } },
    navigator: { userActivation: { hasBeenActive: active } },
    setInterval: (callback) => timers.push(callback),
    clearInterval: (id) => { timers[id - 1] = null; },
    setTimeout: (callback) => callback(),
  });
  const advance = (seconds) => {
    for (let i = 0; i < seconds * 5; i++) {
      context.currentTime += 0.2;
      timers.forEach((callback) => callback?.());
    }
  };
  return { synth, sounds, advance };
}

const song = (notes, instrument = 'bass') => ({ bpm: 120, tracks: [{ instrument, notes }] });

test('stays silent until the player does something', () => {
  const { synth, sounds } = open({ active: false });
  assert.equal(synth.play(song('A4:1')), false);
  assert.equal(synth.effect(song('A4:1')), false);
  assert.equal(sounds.length, 0);
});

test('plays the right notes at the right time', () => {
  const { synth, sounds } = open();
  synth.effect(song('A4:1 -:1 C5:2 A3+G#4:1'));
  assert.deepEqual(sounds.map(({ pitch }) => Math.round(pitch)), [440, 523, 220, 415]);
  assert.deepEqual(sounds.map(({ at }) => Number((at - sounds[0].at).toFixed(3))), [0, 0.5, 1, 1]);
});

test('plays drums, echo and vibrato', () => {
  const { synth, sounds } = open();
  synth.effect(song('kick:1 snare:1 hat:1'));
  assert.deepEqual(sounds.map(({ noise }) => noise), [false, true, true]);
  synth.effect(song('A4:4', 'lead'));
  assert.equal(sounds.at(-1).pitch, 5.5);
});

test('loops without a gap until stopped', () => {
  const { synth, sounds, advance } = open();
  synth.play(song('A3:1 C4:1 E4:1 A4:1'));
  advance(10);
  const gaps = sounds.slice(1).map(({ at }, i) => (at - sounds[i].at).toFixed(3));
  assert.ok(sounds.length > 40);
  assert.deepEqual([...new Set(gaps)], ['0.250']);
  synth.stop();
  const { length } = sounds;
  advance(5);
  assert.equal(sounds.length, length);
});

test('a new song replaces the current one', () => {
  const { synth, sounds, advance } = open();
  synth.play(song('A3:1'));
  synth.play(song('A5:1'));
  sounds.length = 0;
  advance(3);
  assert.ok(sounds.length > 0 && sounds.every(({ pitch }) => pitch === 880));
});

test('can be muted before and during a song', () => {
  const { synth } = open();
  synth.muted = true;
  assert.equal(synth.muted, true);
  synth.play(song('A4:1'));
  synth.muted = false;
  assert.equal(synth.muted, false);
});

test('explains mistakes in a score', () => {
  const { synth } = open();
  assert.throws(() => synth.play(song('H4:1')), /unknown note: H4/);
  assert.throws(() => synth.play(song('A4')), /invalid length: A4/);
  assert.throws(() => synth.play(song('-:4')), /empty score/);
  assert.throws(() => synth.play(song('A4:1', 'flute')), /unknown instrument: flute/);
});
