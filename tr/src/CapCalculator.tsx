import bonus from './bonus.json'
import { fmt, integer, validInteger } from './calculatorUtils'

const options = [bonus.slice(0,2), bonus.slice(2,8), bonus.slice(8,10), bonus.slice(10)]
export const defaultCap = { gear: 85362, choices: [0,3,1,2] }

export function validCap(gear: unknown, choices: unknown) {
  return validInteger(gear) && Array.isArray(choices) && choices.length === options.length &&
    choices.every((choice, i) => validInteger(choice, options[i].length - 1))
}

type Props = typeof defaultCap & {
  setGear: (value: number) => void
  setChoices: (value: number[]) => void
}

export default function CapCalculator({ gear, choices, setGear, setChoices }: Props) {
  const cap = choices.reduce((sum, choice, i) => sum + options[i][choice].xp, 150000 + gear)

  return (
    <>
    <header className="hero">
      <p className="eyebrow">EXP CAP</p>
      <h1>판최 계산기</h1>
      <p className="subtitle">기본 150,000 EXP에 속템 판최경과 선택한 효과를 더합니다.</p>
    </header>
    <section className="timer-card">
      <h2>판당 최대 경험치</h2>
      <output className="result">{fmt(cap)} EXP</output>
    </section>
    <section className="settings-card">
      <h2>효과 설정</h2>
      <label>속템 판최경<input type="number" min="0" value={gear || ''} placeholder="0" onChange={e => setGear(integer(e.target.value))}/></label>
      {options.map((group,i) => <label key={i}>{['홈러닝 포션','러닝 슈즈','커피','버프'][i]}
        <select value={choices[i]} onChange={e => {
          const next = [...choices]
          next[i] = +e.target.value
          setChoices(next)
        }}>{group.map((item,j) => <option key={j} value={j}>{item.xp ? item.name + ' +' + fmt(item.xp) : '없음'}</option>)}</select></label>)}
    </section>
    </>
  )
}
