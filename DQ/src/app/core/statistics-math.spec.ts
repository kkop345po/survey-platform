import {selectionPercent} from './statistics-math';
describe('Option selection share',()=>{
  it('uses 26 selections rather than 14 respondents for 6,5,5,5,5 selections',()=>{
    const counts=[6,5,5,5,5];const total=counts.reduce((a,b)=>a+b,0);
    expect(counts.map(count=>selectionPercent(count,total))).toEqual([23.1,19.2,19.2,19.2,19.2]);
  });
  it('keeps an unselected option at zero and single-choice shares unchanged',()=>{
    expect(selectionPercent(0,4)).toBe(0);expect(selectionPercent(3,4)).toBe(75);
  });
  it('returns zero when there are no selections',()=>{expect(selectionPercent(0,0)).toBe(0);});
});
