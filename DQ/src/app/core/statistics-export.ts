import { Survey } from './models';
import { QuizStatisticsDto } from './survey-api';
import { selectionPercent } from './statistics-math';
export function statisticsCsv(survey:Survey,stats:QuizStatisticsDto):string {
  const rows:(string|number)[][]=[['題號','題目','題型','選項或文字回答','選取次數／文字回答數','選項占全部選取比例(%)','回答人數','未填人數']];
  survey.questions.forEach((question,index)=>{
    const data=stats.questions.find(q=>String(q.questionId)===question.id);const answered=data?.answeredCount??0;
    const missing=Math.max(0,stats.submissionCount-answered);const type=question.type==='single'?'單選題':question.type==='multiple'?'複選題':'文字題';
    if(question.type==='text'){
      const texts=data?.textAnswers??[];
      if(!texts.length)rows.push([index+1,question.title,type,'未填寫',0,'',answered,missing]);
      texts.forEach(text=>rows.push([index+1,question.title,type,text,1,'',answered,missing]));
    }else {
      const counts=question.options.map(option=>data?.options.find(o=>String(o.optionId)===option.id)?.selectCount??0);
      const totalSelections=counts.reduce((total,count)=>total+count,0);
      question.options.forEach((option,i)=>rows.push([index+1,question.title,type,option.label,counts[i],selectionPercent(counts[i],totalSelections),answered,missing]));
    }
  });
  return rows.map(row=>row.map(value=>{
    let text=String(value);if(typeof value==='string' && /^[\s]*[=+\-@]/.test(text))text="'"+text;
    return '"'+text.replace(/"/g,'""')+'"';
  }).join(',')).join('\r\n');
}
