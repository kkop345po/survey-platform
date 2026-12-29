package com.example.survey.service;

import com.example.survey.dto.SubmissionViews.*;
import com.example.survey.dto.QuizViews.PageResult;
import com.example.survey.entity.*;
import com.example.survey.repository.*;
import java.time.*;
import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service @Transactional(readOnly=true)
public class QuizResponseService {
    private final QuizRepository quizzes;
    private final QuizSubmissionRepository submissions;
    private final QuizAnswerDetailRepository answers;
    private final Clock clock;
    private final QuizQueryService query;
    public QuizResponseService(QuizRepository quizzes,QuizSubmissionRepository submissions,QuizAnswerDetailRepository answers,Clock clock,QuizQueryService query) {
        this.quizzes=quizzes;this.submissions=submissions;this.answers=answers;this.clock=clock;this.query=query;
    }
    public PageResult<Summary> list(Long quizId,String keyword,int page,int size) {
        available(quizId);
        if (page<0 || size<1 || size>100 || keyword.length()>254) bad("頁碼須從 0 開始，每頁 1 至 100 筆，搜尋最多 254 字。");
        String pattern="%"+keyword.trim().toLowerCase(Locale.ROOT).replace("\\","\\\\").replace("%","\\%").replace("_","\\_")+"%";
        var result=submissions.findAll((root,query,cb)->cb.and(cb.equal(root.get("quizId"),quizId),
            cb.or(cb.like(cb.lower(root.get("name")),pattern,'\\'),cb.like(cb.lower(root.get("email")),pattern,'\\'))),
            PageRequest.of(page,size,Sort.by(Sort.Direction.DESC,"id")));
        var rows=result.getContent().stream().map(s->new Summary(s.getId(),s.getName(),s.getEmail(),s.getSubmitTime())).toList();
        return new PageResult<>(rows,page,size,result.getTotalElements(),result.getTotalPages());
    }
    public Detail detail(Long quizId,Long submissionId) {
        available(quizId);if(submissionId<=0)bad("作答編號必須是正整數。");
        var row=submissions.findByIdAndQuizId(submissionId,quizId).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"找不到這筆作答，或作答不屬於這份問卷。"));
        Map<String,String> result=new LinkedHashMap<>();
        for (var answer:answers.findBySubmissionIdAndQuizIdOrderByIdAsc(submissionId,quizId)) {
            String id=answer.getQuestionId().toString();
            if (answer.getQuestionType()==QuestionType.TEXT) result.put(id,answer.getAnswerText());
            else result.merge(id,answer.getSelectedOptionId().toString(),(a,b)->a+";"+b);
        }
        return new Detail(row.getId(),row.getQuizId(),new Respondent(row.getName(),row.getPhone(),row.getEmail(),row.getAge()),result,row.getSubmitTime());
    }
    /** 同一唯讀快照匯出全部篩選結果；不依目前畫面的分頁截斷資料。 */
    @Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public byte[] exportCsv(Long quizId,String keyword,boolean includeIdentity) {
        available(quizId);
        if(keyword.length()>254)bad("搜尋最多 254 字。");
        var survey=query.detail(quizId,true);
        String pattern="%"+keyword.trim().toLowerCase(Locale.ROOT).replace("\\","\\\\").replace("%","\\%").replace("_","\\_")+"%";
        var matches=submissions.findAll((root,criteria,cb)->cb.and(cb.equal(root.get("quizId"),quizId),
            cb.or(cb.like(cb.lower(root.get("name")),pattern,'\\'),cb.like(cb.lower(root.get("email")),pattern,'\\'))),
            PageRequest.of(0,5001,Sort.by(Sort.Direction.DESC,"id")));
        if(matches.getTotalElements()>5000)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"每次最多匯出 5,000 筆，請縮小姓名或電子郵件搜尋條件。");
        List<String> header=new ArrayList<>(List.of("作答編號","填寫時間"));
        if(includeIdentity)header.addAll(List.of("姓名","手機","電子郵件","年齡"));
        survey.questions().forEach(q->header.add(q.questionNo()+". "+q.title()));
        StringBuilder csv=new StringBuilder("\uFEFF");appendCsv(csv,header);
        var rows=matches.getContent();
        for(int offset=0;offset<rows.size();offset+=100){
            var batch=rows.subList(offset,Math.min(offset+100,rows.size()));
            Map<Long,Map<Long,List<QuizAnswerDetail>>> grouped=new HashMap<>();
            for(var answer:answers.findByQuizIdAndSubmissionIdInOrderByIdAsc(quizId,batch.stream().map(QuizSubmission::getId).toList()))
                grouped.computeIfAbsent(answer.getSubmissionId(),ignored->new HashMap<>()).computeIfAbsent(answer.getQuestionId(),ignored->new ArrayList<>()).add(answer);
            for(var row:batch){
                List<String> cells=new ArrayList<>(List.of(row.getId().toString(),row.getSubmitTime().toString().replace('T',' ')));
                if(includeIdentity)cells.addAll(Arrays.asList(row.getName(),row.getPhone(),row.getEmail(),row.getAge()==null?"":row.getAge().toString()));
                for(var question:survey.questions()){
                    var details=grouped.getOrDefault(row.getId(),Map.of()).getOrDefault(question.id(),List.of());
                    if(details.isEmpty())cells.add("未填寫");
                    else if(question.type().equals("TEXT"))cells.add(details.getFirst().getAnswerText());
                    else{
                        Set<Long> selected=details.stream().map(QuizAnswerDetail::getSelectedOptionId).collect(java.util.stream.Collectors.toSet());
                        cells.add(question.options().stream().filter(o->selected.contains(o.id())).map(o->o.optionText()).collect(java.util.stream.Collectors.joining("；")));
                    }
                }
                appendCsv(csv,cells);
                if(csv.length()>5_000_000)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"匯出內容過大，請縮小搜尋條件後再試。");
            }
        }
        return csv.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
    }
    private static void appendCsv(StringBuilder csv,List<String> values){
        for(int i=0;i<values.size();i++){
            if(i>0)csv.append(',');String value=values.get(i)==null?"":values.get(i);
            // 引號本身不會阻止試算表執行公式；先保護可能的公式開頭。
            if(value.matches("(?s)^[\\s\\p{Z}]*[=+@-].*"))value="'"+value;
            csv.append('"').append(value.replace("\"","\"\"")).append('"');
        }
        csv.append("\r\n");
    }
    private void available(Long id) {
        if (id<=0)bad("問卷編號必須是正整數。");
        var quiz=quizzes.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"找不到這份問卷。"));
        if (!quiz.isPublished() || LocalDate.now(clock).isBefore(quiz.getStartDate())) throw new ResponseStatusException(HttpStatus.CONFLICT,"問卷進行中或已結束時，才可查看作答紀錄。");
    }
    private static void bad(String message){throw new ResponseStatusException(HttpStatus.BAD_REQUEST,message);}
}
