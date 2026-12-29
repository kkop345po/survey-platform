import {responseCsv} from './response-export';
import {Survey,SurveyResponse} from './models';
describe('Response CSV',()=>{
 const survey:Survey={id:1,name:'範例',description:'說明',startDate:'2026-01-01',endDate:'2026-01-02',published:true,updatedAt:'',questions:[
  {id:'q',title:'內容',type:'multiple',required:true,options:[{id:'a',label:'甲'},{id:'b',label:'乙'}]},
  {id:'t',title:'文字',type:'text',required:false,options:[]}]};
 const response:SurveyResponse={id:1,surveyId:1,submittedAt:'2026-01-01T12:00:00',respondent:{name:'虛構',phone:'0900000000',email:'test@example.com',age:null},answers:{q:'a;b',t:'=SUM(1,2)\n"引用"'}};
 it('omits identity by default while preserving labels and safe quoted answers',()=>{const csv=responseCsv(survey,[response]);expect(csv.startsWith('\uFEFF')).toBeTrue();expect(csv).toContain('甲；乙');expect(csv).not.toContain('test@example.com');expect(csv).toContain('"\'=SUM(1,2)\n""引用"""');});
 it('includes identity only when selected and renders missing answers',()=>{const csv=responseCsv(survey,[{...response,answers:{}}],true);expect(csv).toContain('test@example.com');expect(csv).toContain('0900000000');expect(csv).toContain('未填寫');});
});
