import type { Row } from './litediff.js'
/** `highlight` gets a piece of unchanged code and returns HTML: escape what you do not colour. */
export function renderHtml(rows: Row[], options?: { highlight?: (text: string) => string; open?: boolean }): string
export function renderText(rows: Row[], options?: { color?: boolean; open?: boolean }): string
