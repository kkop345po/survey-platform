import { Database, Question, SurveyResponse, offsetDate } from './models';

export function defaultQuestions(): Question[] {
  return [
    { id: 'satisfaction', title: '你對這次課程的整體感受是？', type: 'single', required: true, options: [{ id: 'excellent', label: '非常滿意' }, { id: 'good', label: '滿意' }, { id: 'fair', label: '普通' }, { id: 'improve', label: '需要改善' }] },
    { id: 'topics', title: '哪些內容對你最有幫助？', type: 'multiple', required: true, options: [{ id: 'practice', label: '實作練習' }, { id: 'explanation', label: '觀念講解' }, { id: 'discussion', label: '交流討論' }, { id: 'materials', label: '課程教材' }] },
    { id: 'feedback', title: '還有什麼想告訴我們的嗎？', type: 'text', required: false, options: [] }
  ];
}

export function createSeed(): Database {
  const stamp = new Date().toISOString();
  const surveys = [
    { id: 3, name: '年度活動意願調查', description: '新的一年，一起創造更多值得期待的時刻。邀請你分享對年度活動的想法，讓每一份期待都有機會實現。', startDate: offsetDate(7), endDate: offsetDate(37), published: true, questions: defaultQuestions(), updatedAt: stamp },
    { id: 2, name: '課程滿意度調查', description: '每一份回饋，都是讓課程更好的起點。花幾分鐘分享你的學習體驗，幫助我們規劃更貼近你的內容。', startDate: offsetDate(-10), endDate: offsetDate(30), published: true, questions: defaultQuestions(), updatedAt: stamp },
    { id: 1, name: '員工旅遊地點投票', description: '山林、海邊，或是城市漫遊？謝謝你和我們一起規劃下一趟旅程。這份問卷已結束，歡迎查看投票結果。', startDate: offsetDate(-40), endDate: offsetDate(-5), published: true, questions: [
      { id: 'destination', title: '你最期待的旅遊地點是？', type: 'single' as const, required: true, options: [{ id: 'mountain', label: '山林步道' }, { id: 'beach', label: '海岸小旅行' }, { id: 'city', label: '城市漫遊' }] },
      { id: 'feedback', title: '想補充的旅遊建議', type: 'text' as const, required: false, options: [] }
    ], updatedAt: stamp },
    { id: 4, name: '工作空間體驗調查', description: '一起打造更舒服的工作日常。這份問卷仍在準備中，可以在後台編輯題目後發布。', startDate: offsetDate(0), endDate: offsetDate(21), published: false, questions: defaultQuestions(), updatedAt: stamp }
  ];
  const comments = ['實作練習很有幫助，希望下次能有更多範例。', '步調很舒服，講解也很清楚。', '期待更多進階主題！', '教材整理得很用心，謝謝。'];
  const responses = Array.from({ length: 18 }, (_, i): SurveyResponse => ({
    id: i + 1, surveyId: i < 12 ? 2 : 1,
    respondent: { name: `示範填答者 ${String(i + 1).padStart(2, '0')}`, phone: `091200${String(i).padStart(4, '0')}`, email: `demo${i + 1}@example.com`, age: 22 + i },
    answers: i < 12 ? { satisfaction: ['excellent', 'good', 'excellent', 'fair'][i % 4], topics: i % 2 ? 'practice;explanation' : 'practice;materials', feedback: comments[i % 4] } : { destination: ['mountain', 'beach', 'beach', 'city'][i % 4], feedback: '期待一起出遊！' },
    submittedAt: new Date(Date.now() - (18 - i) * 3600000 - (i < 12 ? 0 : 7 * 86400000)).toISOString(), demo: true
  }));
  return { version: 1, surveys, responses, nextSurveyId: 5, nextResponseId: 19 };
}
