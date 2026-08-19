import { useEffect, useRef, useState } from 'react';

const PRESETS = [30, 60, 90, 120];

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// Two short beeps synthesized with Web Audio so completion doesn't depend on
// a sound asset. The AudioContext is created during the Start click (a user
// gesture) and reused here, since browsers block unprompted audio.
function playChime(ctx: AudioContext) {
  const now = ctx.currentTime;
  for (const offset of [0, 0.25]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.3, now + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.3);
  }
}

function HoldTimer() {
  const [open, setOpen] = useState(false);
  const [duration, setDuration] = useState(60);
  const [remaining, setRemaining] = useState(60);
  const [running, setRunning] = useState(false);
  const endAtRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const endAt = endAtRef.current;
      if (endAt === null) return;
      const left = Math.max(0, Math.round((endAt - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0) {
        setRunning(false);
        endAtRef.current = null;
        if (audioCtxRef.current) playChime(audioCtxRef.current);
        navigator.vibrate?.([200, 100, 200]);
      }
    }, 200);
    return () => clearInterval(id);
  }, [running]);

  function setDurationAndReset(seconds: number) {
    setDuration(seconds);
    setRemaining(seconds);
    setRunning(false);
    endAtRef.current = null;
  }

  function handleStart() {
    if (!audioCtxRef.current) {
      try {
        audioCtxRef.current = new AudioContext();
      } catch {
        // Web Audio unavailable; timer still works, just silently
      }
    } else if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
    endAtRef.current = Date.now() + remaining * 1000;
    setRunning(true);
  }

  function handlePause() {
    setRunning(false);
    endAtRef.current = null;
  }

  function handleReset() {
    setRunning(false);
    endAtRef.current = null;
    setRemaining(duration);
  }

  return (
    <div className="hold-timer">
      <button type="button" className="hold-timer-toggle" onClick={() => setOpen((v) => !v)}>
        {running ? formatTime(remaining) : 'Timer'}
      </button>

      {open && (
        <>
          <div className="menu-backdrop" onClick={() => setOpen(false)} />
          <div className="hold-timer-panel">
            <div className="hold-timer-display">{formatTime(remaining)}</div>

            <div className="hold-timer-presets">
              {PRESETS.map((seconds) => (
                <button
                  key={seconds}
                  type="button"
                  onClick={() => setDurationAndReset(seconds)}
                  disabled={running || duration === seconds}
                >
                  {seconds}s
                </button>
              ))}
            </div>

            <label>
              Custom seconds
              <input
                type="number"
                min={1}
                value={duration}
                disabled={running}
                onChange={(e) => setDurationAndReset(Math.max(1, Number(e.target.value) || 1))}
              />
            </label>

            <div className="hold-timer-controls">
              {running ? (
                <button type="button" onClick={handlePause}>
                  Pause
                </button>
              ) : (
                <button type="button" onClick={handleStart} disabled={remaining === 0}>
                  {remaining < duration ? 'Resume' : 'Start'}
                </button>
              )}
              <button type="button" onClick={handleReset} disabled={!running && remaining === duration}>
                Reset
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default HoldTimer;
