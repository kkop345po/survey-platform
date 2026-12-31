import { statisticsCsv } from './statistics-export';
import { Survey } from './models';
import { QuizStatisticsDto } from './survey-api';
describe('Statistics CSV export',()=>{
  const survey:Survey={id:1,name:'問卷',description:'說明',startDate:'2026-01-01',endDate:'2099-01-01',published:true,updatedAt:'v#0',questions:[
    {id:'1',title:'單選',type:'single',required:true,options:[{id:'11',label:'滿意'},{id:'12',label:'普通'}]},
    {id:'2',title:'複選',type:'multiple',required:true,options:[{id:'21',label:'教材'},{id:'22',label:'實作'}]},
    {id:'3',title:'文字',type:'text',required:false,options:[]}]};
  const stats:QuizStatisticsDto={quizId:1,submissionCount:4,questions:[{questionId:1,answeredCount:4,options:[{optionId:11,selectCount:3},{optionId:12,selectCount:1}],textAnswers:[]},{questionId:2,answeredCount:2,options:[{optionId:21,selectCount:2},{optionId:22,selectCount:1}],textAnswers:[]},{questionId:3,answeredCount:1,options:[],textAnswers:['多寫一點\n第二行']}]};
  it('uses all option selections as the denominator and includes text answers',()=>{
    const csv=statisticsCsv(survey,stats);
    expect(csv).toContain('"2","複選","複選題","教材","2","66.7","2","2"');
    expect(csv).toContain('"2","複選","複選題","實作","1","33.3","2","2"');
    expect(csv).toContain('"1","單選","單選題","滿意","3","75","4","0"');
    expect(csv).toContain('"多寫一點\n第二行"');
  });
  it('quotes commas and neutralizes spreadsheet formula text',()=>{
    const copy=structuredClone(survey);copy.questions[0].title='=SUM(1,2)';copy.questions[0].options[0].label='+測試';
    const csv=statisticsCsv(copy,stats);expect(csv).toContain('"\'=SUM(1,2)"');expect(csv).toContain('"\'+測試"');
  });
  it('exports zero counts without NaN or Infinity and preserves source data',()=>{
    const original=structuredClone(survey);const csv=statisticsCsv(survey,{quizId:1,submissionCount:0,questions:[]});
    expect(csv).toContain('"0"');expect(csv).not.toContain('NaN');expect(csv).not.toContain('Infinity');expect(survey).toEqual(original);
  });
});
