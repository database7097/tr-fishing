import { useEffect, useRef, useState } from 'react'
import { items } from './trcal.json'
import type { Reading } from './fishingOcr'

const normalize = (value: string) => value.replace(/\s/g, '').toLowerCase()
const candidates = items.map(({name}, index) => ({name, index, key: normalize(name)}))

function ItemPicker({ row, index, choose }: { row: number; index: number; choose: (index: number) => void }) {
  const [query, setQuery] = useState<string | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const term = normalize(query ?? '')
  const matches = candidates.filter(item => item.key.includes(term))
  function close() {
    setQuery(null)
    trigger.current?.focus()
  }
  function select(value: number) {
    choose(value)
    close()
  }
  return <div className="item-picker" onBlur={e => {
    if (!e.currentTarget.contains(e.relatedTarget)) setQuery(null)
  }} onKeyDown={e => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape') close()
  }}>
    <button ref={trigger} type="button" aria-expanded={query !== null}
      aria-label={`아이템 ${row} 검색 및 변경, ${items[index]?.name ?? '미선택'}`}
      onClick={() => setQuery(query === null ? '' : null)}>
      {items[index]?.name ?? '아이템 선택'} <span>검색</span>
    </button>
    {query !== null && <div className="item-options">
      <input autoFocus type="search" aria-label={`아이템 ${row} 이름 검색`} placeholder="이름 일부 입력"
        value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
          e.preventDefault()
          const match = matches.length === 1 ? matches[0] : matches.find(item => item.key === term)
          if (match) select(match.index)
        }}/>
      <div className="item-results" key={term}>
        {matches.map(item => <button type="button" key={item.index} aria-pressed={item.index === index}
          onMouseDown={e => e.preventDefault()}
          onClick={() => select(item.index)}>{item.name}</button>)}
        {!matches.length && <p role="status">검색 결과가 없습니다.</p>}
      </div>
    </div>}
  </div>
}

export default function ScreenshotImport({ counts, apply }: { counts: number[], apply: (next: number[]) => void }) {
  const [rows,setRows] = useState<Reading[]>([])
  const [status,setStatus] = useState('')
  const [busy,setBusy] = useState(false)
  const area = useRef<HTMLDivElement>(null)
  const job = useRef(0)

  async function start(files: FileList) {
    const images = Array.from(files).filter(file => file.type.startsWith('image/'))
    if (!images.length || job.current) return
    job.current++
    setBusy(true)
    setStatus('인식 도구 준비 중…')
    try {
      const { scan } = await import('./fishingOcr')
      const found = await scan(images,setStatus)
      setRows(old => {
        const all = [...old,...found]
        return all.map(row => all.some(other => other !== row && other.index === row.index) ? {...row,selected:false} : row)
      })
      setStatus(found.length ? `${found.length}개를 찾았습니다. 원본과 비교한 뒤 적용할 항목을 선택하세요.` : '수량 막대를 찾지 못했습니다. 이름과 수량이 모두 보이는 원본 크기의 사진을 사용해 주세요.')
    } catch {
      setStatus('인식에 실패했습니다. PNG 또는 JPG 사진으로 다시 시도해 주세요.')
    } finally { job.current = 0; setBusy(false) }
  }

  useEffect(() => {
    function paste(e: ClipboardEvent) {
      if (area.current?.getClientRects().length && e.clipboardData?.files.length) {
        e.preventDefault()
        void start(e.clipboardData.files)
        area.current.scrollIntoView({block:'nearest'})
      }
    }
    window.addEventListener('paste',paste)
    return () => window.removeEventListener('paste',paste)
  }, [])

  const selected = rows.filter(r => r.selected)
  const duplicate = (r: Reading) => r.selected && selected.some(other => other !== r && other.index === r.index)
  const invalid = selected.some(r => r.index < 0 || !r.qty || duplicate(r))
  function update(i: number, patch: Partial<Reading>) {
    setRows(old => old.map((row,j) => i === j ? {...row,...patch} : row))
  }
  function commit() {
    const next = [...counts]
    for (const row of selected) next[row.index] = Number(row.qty)
    apply(next)
    setRows([])
    setStatus(`${selected.length}개 아이템의 수량을 변경했습니다.`)
  }
  return <div className="photo-import" ref={area}>
    <label>스크린샷 불러오기<input type="file" accept="image/*" multiple disabled={busy} onChange={e => {
      if (e.target.files) void start(e.target.files)
      e.target.value = ''
    }}/></label>
    <p>여러 장 선택 또는 Ctrl+V로 붙여넣기 · 사진은 이 기기에서만 처리됩니다.</p>
    <div role="status">{status}</div>
    {!!rows.length && <>
      <button type="button" disabled={busy} onClick={() => setRows(rows.map(r => ({
        ...r, selected: r.index >= 0 && !!r.qty && !rows.some(other => other !== r && other.index === r.index),
      })))}>중복·빈칸 제외 전체 선택</button>{' '}
      <button type="button" disabled={busy} onClick={() => setRows(rows.map(r => ({...r,selected:false})))}>선택 해제</button>
      {rows.map((r,i) => <div className="reading" key={i}>
        <img src={r.preview} alt={`원본 ${i+1}`}/>
        <label><input type="checkbox" checked={r.selected} onChange={e=>update(i,{selected:e.target.checked})}/>적용</label>
        <ItemPicker row={i+1} index={r.index} choose={index=>update(i,{index,selected:true})}/>
        <input aria-label={`수량 ${i+1}`} inputMode="numeric" maxLength={8} value={r.qty} placeholder="수량" onChange={e=>update(i,{qty:e.target.value.replace(/\D/g,''),selected:true})}/>
        <small>{r.index >= 0 && `기존 ${counts[r.index]}개 · `}{duplicate(r) ? '중복 선택' : !r.selected || !r.qty || r.index < 0 ? '확인 필요' : '변경 예정'}</small>
      </div>)}
      {invalid && <p role="alert">선택한 항목의 이름과 수량을 입력하고 같은 아이템은 하나만 선택하세요.</p>}
      <button disabled={busy || invalid || !selected.length} onClick={commit}>선택한 {selected.length}개 수량 덮어쓰기</button>{' '}
      <button disabled={busy} onClick={()=>{setRows([]); setStatus('')}}>취소</button>
    </>}
  </div>
}
