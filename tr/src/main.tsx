import { StrictMode, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import Calculator from './Calculator'

type Crop = { name: string; duration: number; label: string; emoji: string }
const minute = 60 * 1000
const hour = 60 * minute
const day = 24 * hour
const crops: Crop[] = [
  { name: '토마토', duration: 30 * minute, label: '30분', emoji: '🍅' },
  { name: '딸기', duration: 30 * minute, label: '30분', emoji: '🍓' },
  { name: '고구마', duration: 90 * minute, label: '1시간 30분', emoji: '🍠' },
  { name: '수박', duration: 90 * minute, label: '1시간 30분', emoji: '🍉' },
  { name: '목화', duration: 4 * hour, label: '4시간', emoji: '🌱' },
  { name: '알로에', duration: 4 * hour, label: '4시간', emoji: '🪴' },
  { name: '파인애플', duration: 8 * hour, label: '8시간', emoji: '🍍' },
  { name: '바나나', duration: 8 * hour, label: '8시간', emoji: '🍌' },
  { name: '복숭아', duration: 12 * hour, label: '12시간', emoji: '🍑' },
  { name: '레몬', duration: 12 * hour, label: '12시간', emoji: '🍋' },
  { name: '망고', duration: day, label: '1일', emoji: '🥭' },
  { name: '인삼', duration: 5 * day, label: '5일', emoji: '🌿' },
]

type SavedState = {
  endAt: number | null
  custom: boolean
  parts: string[]
  selectedCrop: string
  guildSkill: boolean
  premiumFarming: boolean
}
const storageKey = 'farm-timer-state'

function loadState(): Partial<SavedState> {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
    if (typeof parsed !== 'object' || parsed === null) return {}
    const state: Partial<SavedState> = {}
    if (typeof parsed.endAt === 'number') state.endAt = parsed.endAt
    if (typeof parsed.custom === 'boolean') state.custom = parsed.custom
    if (Array.isArray(parsed.parts) && parsed.parts.length === 4 && parsed.parts.every((p: unknown) => typeof p === 'string')) state.parts = parsed.parts
    if (crops.some(({ name }) => name === parsed.selectedCrop)) state.selectedCrop = parsed.selectedCrop
    if (typeof parsed.guildSkill === 'boolean') state.guildSkill = parsed.guildSkill
    if (typeof parsed.premiumFarming === 'boolean') state.premiumFarming = parsed.premiumFarming
    return state
  } catch {
    return {}
  }
}

const saved = loadState()

function formatTime(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000))
  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  if (days > 0) return `${days}일 ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function playAlarm(onFinish: () => void) {
  const audioContext = new AudioContext()
  const masterGain = audioContext.createGain()
  masterGain.gain.value = 1
  masterGain.connect(audioContext.destination)
  const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 1046.5]
  const duration = 5
  const start = audioContext.currentTime
  for (let t = 0; t < duration; t += notes.length * 0.32) {
    const now = start + t
    notes.forEach((frequency, index) => {
      const offset = index * 0.32
      if (t + offset >= duration) return
      const oscillator = audioContext.createOscillator()
      const gain = audioContext.createGain()
      oscillator.type = 'triangle'
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.001, now + offset)
      gain.gain.exponentialRampToValueAtTime(1, now + offset + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.001, Math.min(now + offset + 0.28, start + duration))
      oscillator.connect(gain).connect(masterGain)
      oscillator.start(now + offset)
      oscillator.stop(Math.min(now + offset + 0.3, start + duration))
    })
  }
  const timeoutId = window.setTimeout(onFinish, duration * 1000)
  return () => {
    window.clearTimeout(timeoutId)
    void audioContext.close()
  }
}

function App() {
  const [tab, setTab] = useState<'수확 타이머' | '낚시 계산기' | '판최 계산기'>('수확 타이머')
  const [custom, setCustom] = useState(saved.custom ?? false)
  const [parts, setParts] = useState(saved.parts ?? ['0', '0', '10', '0'])
  const [selectedCrop, setSelectedCrop] = useState(saved.selectedCrop ?? crops[0].name)
  const [guildSkill, setGuildSkill] = useState(saved.guildSkill ?? false)
  const [premiumFarming, setPremiumFarming] = useState(saved.premiumFarming ?? false)
  const [endAt, setEndAt] = useState<number | null>(saved.endAt ?? null)
  const [remaining, setRemaining] = useState(() => (saved.endAt ? Math.max(0, saved.endAt - Date.now()) : 0))
  const [alarmPlaying, setAlarmPlaying] = useState(false)
  const alarmStopRef = useRef<(() => void) | null>(null)
  const crop = crops.find(({ name }) => name === selectedCrop) ?? crops[0]
  const reduction = (guildSkill ? 20 : 0) + (premiumFarming ? 40 : 0)
  const cropDuration = useMemo(() => crop.duration * (1 - reduction / 100), [crop.duration, reduction])
  const customDuration = parts.reduce((sum, value, i) => sum + Number(value) * [day, hour, minute, 1000][i], 0)
  const calculatedDuration = custom ? customDuration : cropDuration
  const isRunning = endAt !== null && remaining > 0
  const locked = isRunning || alarmPlaying

  useEffect(() => {
    const state: SavedState = { endAt, custom, parts, selectedCrop, guildSkill, premiumFarming }
    try {
      localStorage.setItem(storageKey, JSON.stringify(state))
    } catch {
      // 저장 공간을 쓸 수 없으면 무시
    }
  }, [endAt, custom, parts, selectedCrop, guildSkill, premiumFarming])

  const tabTitle = alarmPlaying
    ? (custom ? '🔔 시간 종료' : '🔔 수확 완료')
    : isRunning
      ? formatTime(remaining) + (custom ? ' · 개인 타이머' : ' · 수확 타이머')
      : tab

  useEffect(() => {
    document.title = tabTitle
  }, [tabTitle])

  useEffect(() => {
    if (endAt === null) return
    const update = () => {
      const nextRemaining = Math.max(0, endAt - Date.now())
      setRemaining(nextRemaining)
      if (nextRemaining === 0) {
        setEndAt(null)
        alarmStopRef.current?.()
        alarmStopRef.current = playAlarm(stopAlarm)
        setAlarmPlaying(true)
      }
    }
    update()
    const intervalId = window.setInterval(update, 250)
    return () => window.clearInterval(intervalId)
  }, [endAt])

  useEffect(() => () => alarmStopRef.current?.(), [])

  const stopAlarm = () => {
    alarmStopRef.current?.()
    alarmStopRef.current = null
    setAlarmPlaying(false)
  }

  const startTimer = () => {
    stopAlarm()
    const finishAt = Date.now() + calculatedDuration
    setEndAt(finishAt)
    setRemaining(calculatedDuration)
  }

  return (
    <main className="app-shell">
      <nav className="tabs" aria-label="도구 선택">
        <button aria-pressed={tab === '수확 타이머'} onClick={() => setTab('수확 타이머')}>수확 타이머{alarmPlaying ? ' 🔔' : isRunning ? ' · 작동 중' : ''}</button>
        <button aria-pressed={tab === '낚시 계산기'} onClick={() => setTab('낚시 계산기')}>낚시 계산기</button>
        <button aria-pressed={tab === '판최 계산기'} onClick={() => setTab('판최 계산기')}>판최 계산기</button>
      </nav>
      {tab !== '수확 타이머' && alarmPlaying && <button className="primary-button" onClick={stopAlarm}>알림음 종료</button>}
      <div hidden={tab === '수확 타이머'}><Calculator showCap={tab === '판최 계산기'} /></div>
      <div hidden={tab !== '수확 타이머'}>
      <section className="hero">
        <p className="eyebrow">FARM TIMER</p>
        <h1>수확 타이머</h1>
        <p className="subtitle">{custom ? '직접 설정한 시간에는 단축 효과가 적용되지 않습니다.' : '농작물을 선택하면 단축 효과가 자동으로 적용됩니다.'}</p>
      </section>

      <div className="tabs" role="group" aria-label="시간 설정 방식">
        <button disabled={locked} aria-pressed={!custom} onClick={() => setCustom(false)}>농작물 선택</button>
        <button disabled={locked} aria-pressed={custom} onClick={() => setCustom(true)}>직접 설정</button>
      </div>
      {custom && <div className="custom-time">
        {['일', '시간', '분', '초'].map((unit, i) => {
          const max = [9999, 23, 59, 59][i]
          return <label key={unit}>{unit}
            <input type="number" inputMode="numeric" min={0} max={max} value={parts[i]}
              disabled={locked} placeholder="0" onFocus={event => event.target.select()}
              onChange={event => {
                const raw = event.target.value
                const value = raw === '' ? '' : String(Math.min(max, Math.max(0, Math.floor(Number(raw)))))
                setParts(previous => previous.map((part, index) => index === i ? value : part))
              }} />
          </label>
        })}
      </div>}

      <section className="timer-card" aria-live="polite">
        <div className="timer-card__topline"><span>{custom ? '⏱️ 직접 설정' : crop.emoji + ' ' + crop.name}</span><span className={isRunning || alarmPlaying ? 'status running' : 'status'}>{alarmPlaying ? '알림 중' : isRunning ? '작동 중' : '대기 중'}</span></div>
        <div className="timer-display">{isRunning ? formatTime(remaining) : formatTime(calculatedDuration)}</div>
        <p className="timer-caption">{custom ? (alarmPlaying ? '시간 종료' : isRunning ? '남은 시간' : calculatedDuration ? '설정 시간' : '1초 이상 입력해 주세요') : isRunning ? '수확 가능할 때까지 남은 시간' : `Feel Good`}</p>
        <div className="timer-actions"><button className="primary-button" disabled={calculatedDuration <= 0} onClick={startTimer}>{isRunning ? '타이머 다시 시작' : '타이머 시작'}</button>{alarmPlaying && <button className="secondary-button" onClick={stopAlarm}>알림음 종료</button>}{endAt !== null && <button className="secondary-button" onClick={() => { setEndAt(null); setRemaining(0); stopAlarm() }}>초기화</button>}</div>
      </section>

      {!custom && <>
      <section className="settings-card">
        <div className="section-heading"><div><p className="section-kicker">BONUS SETTINGS</p><h2>단축 효과</h2></div><strong>{reduction}% 단축</strong></div>
        <label className="option-row"><input type="checkbox" checked={guildSkill} disabled={locked} onChange={(event) => setGuildSkill(event.target.checked)} /><span className="custom-check">✓</span><span><b>길드스킬</b><small>재배 시간 20% 단축</small></span><em>−20%</em></label>
        <label className="option-row"><input type="checkbox" checked={premiumFarming} disabled={locked} onChange={(event) => setPremiumFarming(event.target.checked)} /><span className="custom-check">✓</span><span><b>프리미엄 파밍</b><small>재배 시간 40% 단축</small></span><em>−40%</em></label>
      </section>

      <section className="crops-section">
        <div className="section-heading"><div><p className="section-kicker">CROP LIST</p><h2>농작물 선택</h2></div><span className="crop-count">{crops.length}종</span></div>
        <div className="crop-grid">{crops.map((item) => <button className={`crop-card ${item.name === selectedCrop ? 'selected' : ''}`} key={item.name} disabled={locked} onClick={() => setSelectedCrop(item.name)} aria-pressed={item.name === selectedCrop}><span className="crop-emoji">{item.emoji}</span><span className="crop-name">{item.name}</span><span className="crop-duration">{item.label}</span></button>)}</div>
      </section>
      </>}
      <p className="notice">타이머가 끝나면 알림음이 재생됩니다. 브라우저의 소리 설정을 확인해주세요.</p>
      </div>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
