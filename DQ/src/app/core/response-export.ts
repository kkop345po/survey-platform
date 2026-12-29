import {Survey, SurveyResponse} from './models';
export function responseCsv(survey:Survey,rows:SurveyResponse[],includeIdentity=false):string {
  const header=['作答編號','填寫時間',...(includeIdentity?['姓名','手機','電子郵件','年齡']:[]),...survey.questions.map((q,i)=>`${i+1}. ${q.title}`)];
  const cells:(string|number)[][]=[header,...rows.map(row=>[
    row.id,row.submittedAt.replace('T',' '),...(includeIdentity?[row.respondent.name,row.respondent.phone,row.respondent.email,row.respondent.age??'']:[]),
    ...survey.questions.map(q=>{
      const answer=row.answers[q.id];if(!answer?.trim())return '未填寫';
      return q.type==='text'?answer:q.options.filter(o=>answer.split(';').includes(o.id)).map(o=>o.label).join('；');
    })
  ])];
  return '\uFEFF'+cells.map(row=>row.map(value=>{
    let text=String(value);if(/^[\s]*[=+\-@]/u.test(text))text="'"+text;
    return '"'+text.replace(/"/g,'""')+'"';
  }).join(',')).join('\r\n')+'\r\n';
}
