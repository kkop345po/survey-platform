/** Share of all option selections, not share of respondents (including multi-select). */
export function selectionPercent(count:number,totalSelections:number):number {
  return totalSelections > 0 ? Math.round(count / totalSelections * 1000) / 10 : 0;
}
