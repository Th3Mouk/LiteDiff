export type SourceRow =
  | { t: 'hunk'; text: string }
  | { t: 'add'; new: number; text: string }
  | { t: 'del'; old: number; text: string }
  | { t: 'ctx'; old: number; new: number; text: string }

export interface Part {
  /** `was` is always followed by `now`: the two names of a rename. */
  t: 'same' | 'add' | 'del' | 'was' | 'now'
  text: string
  /** On `was` and `now`. `replaced`: the declaration was not seen changing its name, it may be another thing. */
  as?: 'renamed' | 'replaced'
}

/** Several source rows shown as one line. `from` holds them all. */
export interface MixRow {
  t: 'mix'
  kind: 'merged' | 'moved' | 'renamed' | 'replaced'
  old: number
  new: number
  parts: Part[]
  from: SourceRow[]
}

export interface ImportedName { name: string; module: string }

/** A run of imports shown as one line. `rows` is what opening it shows. */
export interface FoldRow {
  t: 'fold'
  kind: 'imports'
  added: ImportedName[]
  removed: ImportedName[]
  changed: (ImportedName & { was: ImportedName })[]
  rows: (SourceRow | MixRow)[]
}

export type Row = SourceRow | MixRow | FoldRow

export interface Options {
  /** File path: its extension chooses the language. */
  path?: string
  foldImports?: boolean
  mergeImports?: boolean
  mergeLines?: boolean
  renames?: boolean
  /** No merged line gets longer than this. Default: 160. */
  maxWidth?: number
  /** The whole file before the change, to check a rename beyond the lines of the patch. */
  oldText?: string
  /** The whole file after the change. */
  newText?: string
}

export interface DiffFile { path: string; oldPath: string; notes?: string[]; rows: SourceRow[] }

export function parsePatch(patch: string): SourceRow[]
export function parseDiff(diff: string): DiffFile[]
export function condense(rows: SourceRow[], options?: Options): Row[]
export function renamesIn(rows: Row[]): { was: string; now: string; as: 'renamed' | 'replaced'; count: number }[]
