// Synthétiseur rétro : joue des partitions écrites en texte, sans fichier audio.
//
//   const song = {
//     bpm: 120,
//     tracks: [
//       { instrument: 'lead', volume: 0.5, notes: 'E5:2 A4:1 C5:1 -:4' },
//       { volume: 0.8, notes: 'kick:2 snare:2 kick:2 snare:2' },
//     ],
//   };
//   synth.play(song);   // musique en boucle, remplace la précédente
//   synth.effect(song); // bruitage, joué une fois
//   synth.stop();
//   synth.muted = true;
//
// Une note s'écrit nom:durée, en croches. « - » est un silence, « A4+C5:2 » un accord.
const synth = (() => {
  const LOOKAHEAD = 1.5; // secondes programmées d'avance, assez pour un onglet ralenti en arrière-plan
  const SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const INSTRUMENTS = {
    lead: { duty: 0.25, decay: 1.2, echo: 0.28, vibrato: 8 },
    soft: { duty: 0.5, decay: 1.2, echo: 0.28, vibrato: 8 },
    arp: { duty: 0.125, decay: 9, echo: 0.2 },
    bass: { decay: 2 }, // sans duty : onde triangle
  };
  const DRUMS = {
    kick: { gain: 1.6, decay: 14, length: 0.16 },
    snare: { gain: 2, decay: 22, length: 0.16, filter: 'lowpass', cutoff: 4000 },
    hat: { gain: 3, decay: 90, length: 0.04, filter: 'highpass', cutoff: 7000 },
  };

  let context, output, noise, music, muted = false;
  const waves = {};

  function frequency(name) {
    const [, letter, sharp, octave] = name.match(/^([A-G])(#?)(\d)$/) ?? [];
    if (!letter) throw new Error(`note inconnue : ${name}`);
    return 440 * 2 ** ((SEMITONES[letter] + sharp.length - 9) / 12 + Number(octave) - 4);
  }

  function parse(notes) {
    let at = 0;
    const events = notes.trim().split(/\s+/).map((item) => {
      const [names, length] = item.split(':');
      if (!(Number(length) > 0)) throw new Error(`durée invalide : ${item}`);
      const sounds = names === '-' ? [] : names.split('+').map((name) => (
        DRUMS[name] ? { drum: DRUMS[name] } : { frequency: frequency(name) }
      ));
      const event = { sounds, at, length: Number(length) };
      at += event.length;
      return event;
    });
    return { events, length: at };
  }

  // Volume d'un son : attaque nette, puis extinction progressive.
  function envelope(start, length, decay, target, peak = 1) {
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.004);
    gain.gain.setTargetAtTime(0, start + 0.004, 1 / decay);
    gain.gain.setTargetAtTime(0, start + length - 0.02, 0.006);
    gain.connect(target);
    return gain;
  }

  function pulse(duty) {
    const real = Float32Array.from({ length: 41 }, (_, n) => (n ? Math.sin(Math.PI * n * duty) / n : 0));
    return waves[duty] ??= context.createPeriodicWave(real, new Float32Array(41));
  }

  function playNote(pitch, start, length, { duty, decay, vibrato }, target) {
    const shape = duty ? { type: 'custom', periodicWave: pulse(duty) } : { type: 'triangle' };
    const oscillator = new OscillatorNode(context, { ...shape, frequency: pitch });
    oscillator.connect(envelope(start, length, decay, target));
    oscillator.start(start);
    oscillator.stop(start + length + 0.03);
    if (!vibrato || length < 0.4) return;
    const wobble = new OscillatorNode(context, { frequency: 5.5 });
    wobble.connect(new GainNode(context, { gain: vibrato })).connect(oscillator.detune);
    wobble.start(start + 0.2);
    wobble.stop(start + length + 0.03);
  }

  function playDrum({ gain, decay, length, filter, cutoff }, start, target) {
    const volume = envelope(start, length, decay, target, gain);
    let source;
    if (filter) {
      source = new AudioBufferSourceNode(context, { buffer: noise });
      source.connect(new BiquadFilterNode(context, { type: filter, frequency: cutoff })).connect(volume);
    } else {
      source = new OscillatorNode(context);
      source.frequency.setValueAtTime(155, start);
      source.frequency.setTargetAtTime(45, start, 0.036);
      source.connect(volume);
    }
    source.start(start);
    source.stop(start + length + 0.03);
  }

  // Prépare une partition : ses pistes, leur écho, et toutes ses notes dans l'ordre.
  function load(song) {
    const eighth = 30 / song.bpm;
    const master = new GainNode(context);
    const notes = [];
    let duration = 0;
    for (const { instrument = 'lead', volume = 0.5, notes: text } of song.tracks) {
      const voice = INSTRUMENTS[instrument];
      if (!voice) throw new Error(`instrument inconnu : ${instrument}`);
      const { events, length } = parse(text);
      const target = new GainNode(context, { gain: volume });
      target.connect(master);
      if (voice.echo) {
        const delay = new DelayNode(context, { delayTime: eighth * 1.5, maxDelayTime: 5 });
        const feedback = new GainNode(context, { gain: voice.echo });
        target.connect(feedback).connect(delay).connect(master);
        delay.connect(feedback);
      }
      for (const event of events) {
        for (const sound of event.sounds) {
          notes.push({ ...sound, voice, target, at: event.at * eighth, length: event.length * eighth * 0.92 });
        }
      }
      duration = Math.max(duration, length * eighth);
    }
    master.connect(output);
    return { master, duration, notes: notes.sort((a, b) => a.at - b.at) };
  }

  function schedule({ drum, frequency: pitch, voice, target, at, length }, origin) {
    if (drum) playDrum(drum, origin + at, target);
    else playNote(pitch, origin + at, length, voice, target);
  }

  // Jamais de son avant une action du joueur.
  function wake() {
    if (navigator.userActivation?.hasBeenActive === false) return false;
    if (!context) {
      context = new AudioContext();
      output = new GainNode(context, { gain: muted ? 0 : 1 });
      // Écrête en douceur : trop de sons à la fois ne saturent pas.
      const curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 4) / 2);
      output.connect(new GainNode(context, { gain: 0.25 }))
        .connect(new WaveShaperNode(context, { curve })).connect(context.destination);
      noise = new AudioBuffer({ length: context.sampleRate / 4, sampleRate: context.sampleRate });
      noise.getChannelData(0).forEach((_, i, data) => { data[i] = Math.random() * 2 - 1; });
    }
    context.resume();
    return true;
  }

  function stop() {
    if (!music) return;
    const { master, timer } = music;
    clearInterval(timer);
    master.gain.setTargetAtTime(0, context.currentTime, 0.02);
    setTimeout(() => master.disconnect(), 200);
    music = null;
  }

  return {
    stop,
    play(song) {
      if (!wake()) return false;
      const { master, duration, notes } = load(song);
      if (!notes.length) throw new Error('partition vide');
      stop();
      let next = 0;
      let origin = context.currentTime + 0.05;
      const pump = () => {
        const now = context.currentTime;
        if (origin + notes[next].at < now) origin = now - notes[next].at; // en retard : on reprend ici
        while (origin + notes[next].at < now + LOOKAHEAD) {
          schedule(notes[next], origin);
          next += 1;
          if (next === notes.length) {
            next = 0;
            origin += duration;
          }
        }
      };
      pump();
      music = { master, timer: setInterval(pump, 200) };
      return true;
    },
    effect(song) {
      if (!wake()) return false;
      const { master, duration, notes } = load(song);
      const origin = context.currentTime + 0.005;
      for (const note of notes) schedule(note, origin);
      setTimeout(() => master.disconnect(), (duration + 2) * 1000);
      return true;
    },
    get muted() { return muted; },
    set muted(value) {
      muted = Boolean(value);
      output?.gain.setTargetAtTime(muted ? 0 : 1, context.currentTime, 0.02);
    },
  };
})();
