export const fmt = (value: number) => Math.round(value).toLocaleString('ko-KR')
export const integer = (value: string) => Math.min(99999999, Math.max(0, Math.floor(Number(value) || 0)))

export function validInteger(value: unknown, max = 99999999): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max
}
