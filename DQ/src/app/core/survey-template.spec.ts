import {parseTemplate,templateJson,TEMPLATE_MAX_BYTES} from './survey-template';
import {Survey} from './models';
describe('Survey template import and export',()=>{
  const source:Survey={id:99,name:'範本',description:'問卷說明',published:true,startDate:'2020-01-01',endDate:'2020-02-01',updatedAt:'old#5',responseCount:12,
    questions:[{id:'q-old',title:'選擇題',type:'multiple',required:true,options:[{id:'o-old-1',label:'甲'},{id:'o-old-2',label:'乙'}]},{id:'text-old',title:'建議',type:'text',required:false,options:[]}]};
  it('exports structure without source IDs, dates, publication state or response metadata',()=>{
    const text=templateJson(source);expect(text).not.toContain('q-old');expect(text).not.toContain('responseCount');expect(text).not.toContain('2020-01');expect(text).not.toContain('published');
  });
  it('imports as independent unpublished draft with fresh question and option IDs',()=>{
    const result=parseTemplate(templateJson(source));expect(result.id).toBe(0);expect(result.published).toBeFalse();expect(result.updatedAt).toBe('');
    expect(result.questions[0].title).toBe('選擇題');expect(result.questions[0].id).not.toBe('q-old');expect(result.questions[0].options[0].id).not.toBe('o-old-1');
    expect(result.startDate>'2020-02-01').toBeTrue();expect(result.questions[1].options).toEqual([]);
  });
  it('rejects invalid JSON, oversized files and unsupported versions',()=>{
    expect(()=>parseTemplate('broken')).toThrow();expect(()=>parseTemplate('x'.repeat(TEMPLATE_MAX_BYTES+1))).toThrow();
    expect(()=>parseTemplate(templateJson(source).replace('"version": 1','"version": 2'))).toThrow();
  });
  it('rejects excessive questions, duplicate options and unsupported question types',()=>{
    const input=JSON.parse(templateJson(source));input.survey.questions[0].options=['甲',' 甲 '];expect(()=>parseTemplate(JSON.stringify(input))).toThrow();
    input.survey.questions[0].options=['甲','乙'];input.survey.questions[0].type='script';expect(()=>parseTemplate(JSON.stringify(input))).toThrow();
    input.survey.questions=Array.from({length:101},()=>source.questions[1]);expect(()=>parseTemplate(JSON.stringify(input))).toThrow();
  });
  it('accepts UTF-8 BOM and ignores imported identity or publication fields',()=>{
    const input=JSON.parse(templateJson(source));input.survey.id=99;input.survey.published=true;input.survey.responses=[{email:'private@example.com'}];
    const result=parseTemplate('\uFEFF'+JSON.stringify(input));expect(result.id).toBe(0);expect(result.published).toBeFalse();expect(JSON.stringify(result)).not.toContain('private@example.com');
  });
});
