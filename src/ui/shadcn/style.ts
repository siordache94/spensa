import type { CSSProperties } from 'react'
export type StyleProps = {
  w?: number | string
  h?: number | string
  mih?: number | string
  miw?: number | string
  maw?: number | string
  p?: number | string
  px?: number | string
  py?: number | string
  pt?: number | string
  pb?: number | string
  pl?: number | string
  pr?: number | string
  m?: number | string
  mt?: number | string
  mb?: number | string
  mx?: number | string
  my?: number | string
  bg?: string
  c?: string
  ff?: string
  fz?: number | string
  fw?: number | string
  ta?: CSSProperties['textAlign']
  flex?: number | string
  style?: CSSProperties
}
const spacing: Record<string, number> = { hair: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24 }
export function length(value: number | string | undefined): string | undefined {
  if (value === undefined || value === null || value === '') return undefined
  if (typeof value === 'number') return `${value}px`
  return spacing[value] === undefined ? value : `${spacing[value]}px`
}
function color(value: string | undefined): string | undefined {
  if (value === 'dimmed') return 'var(--muted-foreground)'
  if (value === 'red') return 'var(--destructive)'
  if (value === 'orange.7' || value === 'yellow') return 'var(--primary)'
  return value
}
export function styleProps(props: StyleProps): CSSProperties {
  const out: CSSProperties = {
    width: length(props.w),
    height: length(props.h),
    minHeight: length(props.mih),
    minWidth: length(props.miw),
    maxWidth: length(props.maw),
    padding: length(props.p),
    paddingInline: length(props.px),
    paddingBlock: length(props.py),
    paddingTop: length(props.pt),
    paddingBottom: length(props.pb),
    paddingLeft: length(props.pl),
    paddingRight: length(props.pr),
    margin: length(props.m),
    marginTop: length(props.mt),
    marginBottom: length(props.mb),
    marginInline: length(props.mx),
    marginBlock: length(props.my),
    backgroundColor: props.bg,
    color: color(props.c),
    fontFamily: props.ff,
    fontSize: length(props.fz),
    fontWeight: props.fw as CSSProperties['fontWeight'],
    textAlign: props.ta,
    flex: props.flex as CSSProperties['flex'],
    ...props.style,
  }
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined)) as CSSProperties
}
export function controlSize(size?: string): number | undefined {
  if (size === 'xs') return 28
  if (size === 'sm' || size === 'compact-sm') return 32
  if (size === 'md' || size === 'compact-md') return 36
  if (size === 'lg' || size === 'compact-lg') return 40
  return undefined
}