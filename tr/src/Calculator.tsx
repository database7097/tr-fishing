import { memo, useEffect, useState } from 'react'
import { items, levels } from './trcal.json'
import CapCalculator, { defaultCap, validCap } from './CapCalculator'
import { fmt, integer, validInteger } from './calculatorUtils'
import './calculator.css'
import ScreenshotImport from './ScreenshotImport'

const seoulDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' })

const range = (start: number, end: number) => Array.from({ length: end - start }, (_, i) => start + i)
const fishGroups = [
  { name: '갯지렁이류', indices: range(0, 6) },
  { name: '황금 갯지렁이류', indices: range(18, 24).reverse() },
  { name: '다이아 갯지렁이류(비싼 지렁이)', indices: range(12, 18).reverse() },
  { name: '보너스 물고기', indices: [44, 43, 42] },
  { name: '이벤트 물고기', indices: [...range(24, 30), 45, 46, 47] },
  { name: '트리플 황금 갯지렁이류', indices: range(30, 36) },
  { name: '트리플 다이아 갯지렁이류', indices: range(36, 42) },
  { name: '비공정 물고기', indices: range(98, items.length) },
  { name: '기타 물고기', indices: range(6, 12) },
]
const groups = [
  ...fishGroups,
  { name: '상자', indices: range(48, 66) },
  { name: '쓰레기', indices: range(66, 70) },
  { name: '포션', indices: range(70, 74) },
  { name: '푸딩', indices: range(74, 82) },
  { name: '캔디', indices: range(82, 90) },
  { name: '젤리', indices: range(90, 98) },
]

const sample = items.map(item => item.qty)

const storageKey = 'tr.fishingCalculator.v1'
const defaults = { current: 58, goal: 59, percent: '20.73', counts: sample, lastModified: '', ...defaultCap }

function loadCalculator() {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return defaults
    const { current, goal, percent, counts, gear, choices, lastModified } = JSON.parse(raw)
    if (!validInteger(current, levels.length - 2) || !validInteger(goal, levels.length - 1) || goal <= current ||
        typeof percent !== 'string' || !(Number(percent) >= 0 && Number(percent) <= 100) ||
        !validCap(gear, choices) ||
        !counts || typeof counts !== 'object' || Array.isArray(counts)) return defaults
    return {
      current, goal, percent, gear, choices,
      lastModified: typeof lastModified === 'string' ? lastModified : '',
      counts: items.map(({ name }) => validInteger(counts[name]) ? counts[name] : 0),
    }
  } catch {
    return defaults
  }
}

export default memo(function Calculator({ showCap }: { showCap: boolean }) {
  const [initial] = useState(loadCalculator)
  const [current, setCurrent] = useState(initial.current)
  const [goal, setGoal] = useState(initial.goal)
  const [percent, setPercent] = useState(initial.percent)
  const [counts, updateCounts] = useState<number[]>(initial.counts)
  const [lastModified, setLastModified] = useState(initial.lastModified)

  function changePercent(value: string) {
    const next = +value > 100 ? '100' : +value < 0 ? '0' : value
    setPercent(next)
    if (Number(next) !== Number(percent)) setLastModified(seoulDate.format(Date.now()))
  }

  function setCounts(next: number[]) {
    if (next.every((count, i) => count === counts[i])) return
    updateCounts(next)
    setLastModified(seoulDate.format(Date.now()))
  }
  const [gear, setGear] = useState(initial.gear)
  const [choices, setChoices] = useState<number[]>(initial.choices)
  const [query, setQuery] = useState('')
  const [saveFailed, setSaveFailed] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        current, goal, percent, gear, choices, lastModified,
        counts: Object.fromEntries(items.map(({ name }, i) => [name, counts[i]])),
      }))
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [current, goal, percent, counts, gear, choices, lastModified])

  const rows = items.map((item, i) => ({
    ...item, i, count: counts[i], exp: item.xp * counts[i],
    coins: item.coin * (i >= 66 && i < 70 ? Math.floor(counts[i]/10) : counts[i]),
  }))
  const sections = groups.map(({ name, indices }) => {
    const list = indices.map(i => rows[i])
    return {
      name, list: list.filter(row => row.name.includes(query.trim())),
      exp: list.reduce((sum, row) => sum + row.exp, 0),
      coins: list.reduce((sum, row) => sum + row.coins, 0),
    }
  })
  const [box, trash, potion, pudding, candy, jelly] = sections.slice(fishGroups.length)
  const farm = pudding.exp + candy.exp + jelly.exp
  const fish = sections.slice(0, fishGroups.length)
  const catchExp = fish.reduce((sum, group) => sum + group.exp, 0)
  const coins = fish.reduce((sum, group) => sum + group.coins, trash.coins)
  const total = catchExp + farm + box.exp + potion.exp
  const earned = levels[current].need * Number(percent) / 100
  const gap = levels[goal].xp - levels[current].xp
  const remaining = gap - earned - total
  const progress = Math.floor((earned + total) / gap * 100)
  const worms = Math.floor(rows[23].coins / 300) * 10

  const warning = saveFailed && <p role="alert">브라우저에 저장할 수 없습니다. 페이지를 닫거나 새로고침하면 입력값이 사라질 수 있습니다.</p>
  return <>
  <div className="calc" hidden={!showCap}>
    {warning}
    <CapCalculator gear={gear} choices={choices} setGear={setGear} setChoices={setChoices} />
  </div>

  <div className="calc" hidden={showCap}>
    <header className="hero">
      <p className="eyebrow">FISHING EXP</p>
      <h1>낚시 계산기</h1>
      <p className="subtitle">현재 레벨과 보유 수량을 입력하면 목표까지 남은 경험치를 계산합니다.</p>
      {warning}
    </header>
    <section className="timer-card">
      <div className="timer-card__topline"><span>{remaining > 0 ? '목표까지 남은 EXP' : '목표 달성 · 초과 EXP'}</span><b>달성도 {fmt(progress)}%</b></div>
      <strong className="result">{fmt(Math.abs(remaining))}</strong>
      <progress value={Math.min(progress,100)} max="100" aria-label="목표 달성도"/>
      <div className="stats">{Object.entries({'현재 누적': levels[current].xp + earned, '총 획득 EXP': total, 어획물: catchExp, 팜: farm, 상자: box.exp, 포션: potion.exp}).map(([key,value]) =>
        <span key={key}>{key}<b>{fmt(value)}</b></span>)}
        <span>마지막 변경일<b>{lastModified ? <time dateTime={lastModified}>{lastModified}</time> : '—'}</b></span>
      </div>
    </section>
    <section className="settings-card">
      <h2>레벨 설정</h2>
      <label>현재 레벨<select value={current} onChange={e => {
        const index = Number(e.target.value)
        setCurrent(index)
        setGoal(Math.max(index + 1, goal))
      }}>{levels.slice(0,-1).map((level,i) => <option key={i} value={i}>{level.name}</option>)}</select></label>
      <label>현재 진행률 (%)<input type="number" min="0" max="100" step="any" value={percent}
        onChange={e => changePercent(e.target.value)}/></label>
      <label>목표 레벨<select value={goal} onChange={e => setGoal(+e.target.value)}>
        {levels.map((level,i) => i > current && <option key={i} value={i}>{level.name}</option>)}</select></label>
    </section>
    <section className="settings-card">
      <div className="section-heading"><h2>보유 수량</h2><button onClick={() => setCounts(sample.map(() => 0))}>수량 초기화</button></div>
      <ScreenshotImport counts={counts} apply={setCounts} />
      <p>전체 {fmt(coins)} 코인 · 어획물 EXP에 비공정 물고기가 포함됩니다.</p>
      <input type="search" aria-label="아이템 검색" placeholder="아이템 이름 검색" value={query} onChange={e => setQuery(e.target.value)}/>
      {sections.every(section => !section.list.length) && <p>검색 결과가 없습니다.</p>}
      {sections.map(({name, list, exp, coins}, g) => list.length > 0 && <details key={name} open={!!query || g === 0}>
        <summary>{name} <small>{name !== '쓰레기' && fmt(exp) + ' EXP '}{coins > 0 && ' · ' + fmt(coins) + ' 코인'}</small></summary>
        {list.map(row => <label key={row.i}><span>{row.name}
          <small>{name === '쓰레기' ? '10개당 ' + row.coin + ' 코인' : fmt(row.xp) + ' EXP × ' + fmt(row.count) + ' = ' + fmt(row.exp)}
          {row.coin > 0 && ' · ' + fmt(row.coins) + ' 코인'}</small></span>
          <input type="number" min="0" max="99999999" placeholder="0" value={row.count || ''} onChange={e => {
            const next = [...counts]
            next[row.i] = integer(e.target.value)
            setCounts(next)
          }}/></label>)}
      </details>)}
      <p>황금 하트 연어 교환 · 여왕 지렁이 {fmt(worms)}개 / 기대 {fmt(worms * 22056)} EXP</p>
    </section>
  </div>
  </>
})
