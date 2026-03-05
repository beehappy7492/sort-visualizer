import { useState, useEffect, useRef, useCallback } from 'react'

const ALGORITHMS = ['Bubble Sort', 'Selection Sort', 'Insertion Sort', 'Merge Sort', 'Quick Sort', 'Heap Sort']
const COLORS = { default: '#1e90ff', comparing: '#ff4757', sorted: '#2ed573', pivot: '#ffa502', swapping: '#eccc68' }
const BAR_COUNT = 80
const DELAY_MS = 12

function randomArray(n) {
  return Array.from({ length: n }, (_, i) => ({ val: Math.floor(Math.random() * 95) + 5, state: 'default', id: i }))
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)) }

// ── generators ────────────────────────────────────────────────────────────────
async function* bubbleGen(arr) {
  const a = arr.map(x => ({ ...x }))
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < a.length - i - 1; j++) {
      a[j].state = 'comparing'; a[j + 1].state = 'comparing'
      yield [...a]
      if (a[j].val > a[j + 1].val) {
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
        a[j].state = 'swapping'; a[j + 1].state = 'swapping'
        yield [...a]
      }
      a[j].state = 'default'; a[j + 1].state = 'default'
    }
    a[a.length - i - 1].state = 'sorted'
  }
  yield [...a]
}

async function* selectionGen(arr) {
  const a = arr.map(x => ({ ...x }))
  for (let i = 0; i < a.length; i++) {
    let minIdx = i; a[i].state = 'pivot'
    for (let j = i + 1; j < a.length; j++) {
      a[j].state = 'comparing'; yield [...a]
      if (a[j].val < a[minIdx].val) { if (minIdx !== i) a[minIdx].state = 'default'; minIdx = j; a[j].state = 'pivot' }
      else a[j].state = 'default'
    }
    if (minIdx !== i) { [a[i], a[minIdx]] = [a[minIdx], a[i]]; a[i].state = 'swapping'; a[minIdx].state = 'swapping'; yield [...a] }
    a[i].state = 'sorted'; if (minIdx !== i) a[minIdx].state = 'default'
  }
  yield [...a]
}

async function* insertionGen(arr) {
  const a = arr.map(x => ({ ...x }))
  a[0].state = 'sorted'
  for (let i = 1; i < a.length; i++) {
    let j = i; a[j].state = 'comparing'
    while (j > 0 && a[j].val < a[j - 1].val) {
      a[j - 1].state = 'swapping'; yield [...a]
      ;[a[j], a[j - 1]] = [a[j - 1], a[j]]; j--
      a[j + 1].state = 'sorted'
    }
    a[j].state = 'sorted'
  }
  yield [...a]
}

async function* mergeGen(arr) {
  const a = arr.map(x => ({ ...x }))
  function* merge(lo, hi) {
    if (hi - lo < 2) return
    const mid = (lo + hi) >> 1
    yield* merge(lo, mid); yield* merge(mid, hi)
    const left = a.slice(lo, mid).map(x => ({ ...x }))
    const right = a.slice(mid, hi).map(x => ({ ...x }))
    let i = 0, j = 0, k = lo
    while (i < left.length && j < right.length) {
      a[k].state = 'comparing'; yield [...a]
      if (left[i].val <= right[j].val) { a[k] = { ...left[i++], state: 'swapping' } }
      else { a[k] = { ...right[j++], state: 'swapping' } }
      yield [...a]; a[k].state = 'sorted'; k++
    }
    while (i < left.length) { a[k] = { ...left[i++], state: 'sorted' }; yield [...a]; k++ }
    while (j < right.length) { a[k] = { ...right[j++], state: 'sorted' }; yield [...a]; k++ }
  }
  yield* merge(0, a.length)
  a.forEach(x => x.state = 'sorted'); yield [...a]
}

async function* quickGen(arr) {
  const a = arr.map(x => ({ ...x }))
  function* partition(lo, hi) {
    if (lo >= hi) { if (lo < a.length) a[lo].state = 'sorted'; return }
    const pv = a[hi].val; a[hi].state = 'pivot'; let i = lo
    for (let j = lo; j < hi; j++) {
      a[j].state = 'comparing'; yield [...a]
      if (a[j].val <= pv) { [a[i], a[j]] = [a[j], a[i]]; a[i].state = 'swapping'; a[j].state = 'swapping'; yield [...a]; a[i].state = 'default'; i++ }
      a[j].state = 'default'
    }
    ;[a[i], a[hi]] = [a[hi], a[i]]; a[i].state = 'sorted'; a[hi].state = 'default'; yield [...a]
    yield* partition(lo, i - 1); yield* partition(i + 1, hi)
  }
  yield* partition(0, a.length - 1)
  a.forEach(x => x.state = 'sorted'); yield [...a]
}

async function* heapGen(arr) {
  const a = arr.map(x => ({ ...x }))
  function* heapify(n, i) {
    let largest = i, l = 2 * i + 1, r = 2 * i + 2
    a[i].state = 'pivot'; if (l < n) a[l].state = 'comparing'; if (r < n) a[r].state = 'comparing'
    yield [...a]
    if (l < n && a[l].val > a[largest].val) largest = l
    if (r < n && a[r].val > a[largest].val) largest = r
    if (largest !== i) {
      [a[i], a[largest]] = [a[largest], a[i]]; a[i].state = 'swapping'; a[largest].state = 'swapping'
      yield [...a]; a[i].state = 'default'; a[largest].state = 'default'
      yield* heapify(n, largest)
    } else { a[i].state = 'default'; if (l < n) a[l].state = 'default'; if (r < n) a[r].state = 'default' }
  }
  for (let i = Math.floor(a.length / 2) - 1; i >= 0; i--) yield* heapify(a.length, i)
  for (let i = a.length - 1; i > 0; i--) {
    ;[a[0], a[i]] = [a[i], a[0]]; a[i].state = 'sorted'; a[0].state = 'swapping'; yield [...a]; a[0].state = 'default'
    yield* heapify(i, 0)
  }
  a[0].state = 'sorted'; yield [...a]
}

const GENS = {
  'Bubble Sort': bubbleGen, 'Selection Sort': selectionGen, 'Insertion Sort': insertionGen,
  'Merge Sort': mergeGen, 'Quick Sort': quickGen, 'Heap Sort': heapGen,
}

export default function App() {
  const [bars, setBars] = useState(() => randomArray(BAR_COUNT))
  const [algo, setAlgo] = useState('Quick Sort')
  const [running, setRunning] = useState(false)
  const [done, setDone] = useState(false)
  const [stats, setStats] = useState({ comparisons: 0, swaps: 0, frames: 0 })
  const stopRef = useRef(false)

  const reset = useCallback(() => {
    stopRef.current = true
    setBars(randomArray(BAR_COUNT))
    setDone(false)
    setStats({ comparisons: 0, swaps: 0, frames: 0 })
  }, [])

  const run = useCallback(async () => {
    if (running) return
    stopRef.current = false
    setRunning(true); setDone(false)
    const gen = GENS[algo](bars)
    let frames = 0, comps = 0, swaps = 0
    for await (const frame of gen) {
      if (stopRef.current) break
      frames++
      comps += frame.filter(b => b.state === 'comparing').length / 2
      swaps += frame.filter(b => b.state === 'swapping').length / 2
      setBars(frame)
      setStats({ comparisons: Math.round(comps), swaps: Math.round(swaps), frames })
      await sleep(DELAY_MS)
    }
    setRunning(false)
    if (!stopRef.current) setDone(true)
  }, [running, algo, bars])

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', padding: '1.5rem 2rem' }}>
      {/* Header */}
      <div style={{ marginBottom: '1.2rem' }}>
        <h1 style={{ fontSize: '1.4rem', letterSpacing: '0.12em', color: '#fff', marginBottom: '0.2rem' }}>
          SORT VISUALIZER
        </h1>
        <p style={{ fontSize: '0.72rem', color: '#555', letterSpacing: '0.08em' }}>
          {BAR_COUNT} elements · watch algorithms compete
        </p>
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', gap: '0.7rem', flexWrap: 'wrap', marginBottom: '1.2rem', alignItems: 'center' }}>
        {ALGORITHMS.map(a => (
          <button key={a} onClick={() => { if (!running) { setAlgo(a); reset() } }}
            style={{
              padding: '0.35rem 0.8rem', fontSize: '0.72rem', letterSpacing: '0.06em',
              border: `1px solid ${a === algo ? '#1e90ff' : '#333'}`,
              background: a === algo ? '#1e90ff18' : 'transparent',
              color: a === algo ? '#1e90ff' : '#777',
              borderRadius: '4px', cursor: 'pointer', transition: 'all 0.15s',
              fontFamily: 'inherit',
            }}>
            {a}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <button onClick={reset} disabled={running}
          style={{
            padding: '0.35rem 1.1rem', fontSize: '0.72rem', letterSpacing: '0.08em',
            border: '1px solid #444', background: 'transparent', color: '#aaa',
            borderRadius: '4px', cursor: running ? 'not-allowed' : 'pointer', fontFamily: 'inherit',
          }}>
          SHUFFLE
        </button>
        <button onClick={running ? () => { stopRef.current = true; setRunning(false) } : run}
          style={{
            padding: '0.35rem 1.4rem', fontSize: '0.72rem', letterSpacing: '0.08em',
            border: `1px solid ${running ? '#ff4757' : '#2ed573'}`,
            background: running ? '#ff475718' : '#2ed57318',
            color: running ? '#ff4757' : '#2ed573',
            borderRadius: '4px', cursor: 'pointer', fontFamily: 'inherit',
          }}>
          {running ? 'STOP' : done ? 'REPLAY' : 'SORT'}
        </button>
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', gap: '1.2rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
        {Object.entries(COLORS).map(([k, v]) => (
          <span key={k} style={{ fontSize: '0.65rem', color: v, letterSpacing: '0.06em', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: v, display: 'inline-block' }} />
            {k.toUpperCase()}
          </span>
        ))}
      </div>

      {/* Bars */}
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '1px', height: '340px', padding: '0 2px' }}>
        {bars.map((b, i) => (
          <div key={b.id} style={{
            flex: 1, height: `${(b.val / 100) * 340}px`,
            background: COLORS[b.state] || COLORS.default,
            borderRadius: '2px 2px 0 0',
            transition: 'height 0.05s, background 0.08s',
            boxShadow: b.state !== 'default' ? `0 0 6px ${COLORS[b.state]}88` : 'none',
          }} />
        ))}
      </div>

      {/* Stats */}
      <div style={{ marginTop: '1rem', display: 'flex', gap: '2rem', borderTop: '1px solid #1a1a1a', paddingTop: '0.9rem' }}>
        {[['ALGO', algo], ['COMPARISONS', stats.comparisons], ['SWAPS', stats.swaps], ['FRAMES', stats.frames]].map(([label, val]) => (
          <div key={label}>
            <div style={{ fontSize: '0.6rem', color: '#444', letterSpacing: '0.1em', marginBottom: '0.2rem' }}>{label}</div>
            <div style={{ fontSize: '0.9rem', color: done ? '#2ed573' : '#aaa', fontFamily: 'inherit' }}>{val}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
