export type SourceRow =
  | { t: 'hunk'; text: string }
  | { t: 'add'; new: number; text: string }
  | { t: 'del'; old: number; text: string }
  | { t: 'ctx'; old: number; new: number; text: string }

export interface Part {
  /** `was` is always followed by `now`: the two names of a rename. */
  t: 'same' | 'add' | 'del' | 'was' | 'now'
  text: string
  /**
   * On `was` and `now`. `replaced`: the declaration was not seen changing its name, it may be another thing.
   * On `add` and `del`, `indent`: the spaces that an indented line gained or lost.
   */
  as?: 'renamed' | 'replaced' | 'indent'
  /** On `was`: the first line of the file that has this name. Drawing the old name of a rename only there is enough. */
  first?: true
}

/**
 * Several source rows shown as one line. `from` holds them all.
 * `wrapped`: the same code, only its line breaks are new. A line cut into several gives one such row per line, with the items it
 * gained as plain `add` rows between them. Several lines joined into one give one row: `merged` when it also lost something.
 */
export interface MixRow {
  t: 'mix'
  kind: 'merged' | 'moved' | 'renamed' | 'replaced' | 'indented' | 'wrapped'
  /** Missing on a `wrapped` row that is not the first one of its line: only the first stands for the old line. */
  old?: number
  new: number
  parts: Part[]
  from: SourceRow[]
}

export interface ImportedName { name: string; module: string }

/** A run of imports shown as one line. `rows` is what opening it shows. */
export interface ImportsRow {
  t: 'fold'
  kind: 'imports'
  added: ImportedName[]
  removed: ImportedName[]
  changed: (ImportedName & { was: ImportedName })[]
  rows: (SourceRow | MixRow)[]
}

/** A block that only moved sideways, shown as one line. `rows` holds each of its lines, once. */
export interface IndentRow {
  t: 'fold'
  kind: 'indent'
  /** How many characters each line gained in front; negative when it lost them. */
  by: number
  rows: (SourceRow | MixRow)[]
}

export type FoldRow = ImportsRow | IndentRow
export type Row = SourceRow | MixRow | FoldRow

export interface Options {
  /** File path: its extension chooses the language. */
  path?: string
  foldImports?: boolean
  mergeImports?: boolean
  mergeLines?: boolean
  renames?: boolean
  foldIndents?: boolean
  /** A line cut into several, or several joined into one, in the layout of the new code. */
  wraps?: boolean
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
/** A row as one line of code. `new` by default. Names of an import that only changed order are in their new order on both sides. */
export function textOf(row: SourceRow | MixRow, side?: 'new' | 'old'): string
/** A piece of coloured code: Shiki's tokens fit as they are. */
export interface Token { content: string }
/** The parts of a merged row, each with the tokens of your highlighter that it covers. */
export function withTokens<T extends Token>(row: MixRow, tokens?: T[] | null, oldTokens?: T[] | null): (Part & { tokens: (T | Token)[] })[]
export function renamesIn(rows: Row[]): { was: string; now: string; as: 'renamed' | 'replaced'; count: number }[]
