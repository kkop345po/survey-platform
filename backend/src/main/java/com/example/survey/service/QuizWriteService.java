package com.example.survey.service;

import com.example.survey.dto.QuizWrites.*;
import com.example.survey.dto.QuizViews.Detail;
import com.example.survey.entity.*;
import com.example.survey.repository.*;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class QuizWriteService {
    private final QuizRepository quizzes;
    private final QuestionRepository questions;
    private final QuestionOptionRepository options;
    private final QuizSubmissionRepository submissions;
    private final QuizAnswerDetailRepository answers;
    private final QuizQueryService query;
    private final Clock clock;
    public QuizWriteService(QuizRepository quizzes, QuestionRepository questions, QuestionOptionRepository options,
        QuizSubmissionRepository submissions, QuizAnswerDetailRepository answers, QuizQueryService query, Clock clock) {
        this.quizzes=quizzes;this.questions=questions;this.options=options;this.submissions=submissions;this.answers=answers;this.query=query;this.clock=clock;
    }
    public Detail create(Save input) {
        validateSurvey(input);
        Quiz quiz=quizzes.saveAndFlush(new Quiz(input.title().trim(),input.description().trim(),input.startDate(),input.endDate(),input.published(),LocalDateTime.now(clock)));
        saveQuestions(quiz.getId(),input.questions());
        return query.detail(quiz.getId(),true);
    }
    public Detail update(Long id,Save input) {
        Quiz quiz=locked(id); editable(quiz); version(quiz,input.version()); validateSurvey(input);
        // 已發布問卷不可透過儲存草稿撤回；開始後禁止變更題目與選項。
        if (quiz.isPublished() && !input.published()) conflict("已發布問卷不可改回草稿。");
        if (submissions.countByQuizId(id)>0) conflict("已有作答的問卷無法修改。");
        var old=questions.findByQuizIdOrderByQuestionNoAsc(id);
        var ids=old.stream().map(Question::getId).toList();
        if (!ids.isEmpty()) { options.deleteAll(options.findByQuestionIdInOrderByOptionNoAsc(ids)); options.flush(); }
        questions.deleteAll(old); questions.flush();
        quiz.revise(input.title().trim(),input.description().trim(),input.startDate(),input.endDate(),input.published(),LocalDateTime.now(clock));
        quizzes.flush(); saveQuestions(id,input.questions());
        return query.detail(id,true);
    }
    public Detail publish(Long id,Publish input) {
        Quiz quiz=locked(id); editable(quiz); version(quiz,input.version());
        if (quiz.isPublished()) conflict("問卷已經發布。");
        if (quiz.getStartDate().isBefore(LocalDate.now(clock))) bad("開始日期已過，請先更新問卷日期。");
        if (questions.findByQuizIdOrderByQuestionNoAsc(id).isEmpty()) bad("至少需要一道題目才能發布。");
        quiz.publish(LocalDateTime.now(clock));quizzes.flush();return query.detail(id,true);
    }
    public Deleted delete(DeleteBatch input) {
        var items=input.quizzes().stream().sorted(Comparator.comparing(DeleteItem::id)).toList();
        if (items.stream().map(DeleteItem::id).distinct().count()!=items.size()) bad("請勿重複選取同一份問卷。");
        List<Quiz> selected=new ArrayList<>();
        // 一律按編號鎖定，全部通過後才刪除，與編輯／作答共用主檔鎖。
        for (var item:items) {
            Quiz quiz=locked(item.id());editable(quiz);version(quiz,item.version());
            if (submissions.countByQuizId(quiz.getId())>0) conflict("已有作答的問卷無法刪除，請保留作答紀錄。");
            selected.add(quiz);
        }
        for (Quiz quiz:selected) {
            var rows=questions.findByQuizIdOrderByQuestionNoAsc(quiz.getId());var ids=rows.stream().map(Question::getId).toList();
            if (!ids.isEmpty()) {options.deleteAll(options.findByQuestionIdInOrderByOptionNoAsc(ids));options.flush();}
            questions.deleteAll(rows);questions.flush();quizzes.delete(quiz);
        }
        quizzes.flush();return new Deleted(selected.stream().map(Quiz::getId).toList());
    }
    private void validateSurvey(Save input) {
        if (input.startDate().isBefore(LocalDate.now(clock)) || input.endDate().isBefore(input.startDate())) bad("開始日期不可早於今天，結束日期不可早於開始日期。");
        for (var q:input.questions()) {
            if (q.type()==QuestionType.TEXT && !q.options().isEmpty()) bad("文字題不可設定選項。");
            if (q.type()!=QuestionType.TEXT && (q.options().size()<2 || new HashSet<>(q.options().stream().map(String::trim).toList()).size()!=q.options().size())) bad("選擇題需要兩個以上、不重複的選項。");
        }
    }
    private void saveQuestions(Long id,List<QuestionInput> input) {
        int no=0;
        for (var q:input) {
            Question row=questions.saveAndFlush(new Question(id,++no,q.title().trim(),q.type(),q.required()));
            int optionNo=0; for (String text:q.options()) options.save(new QuestionOption(row.getId(),++optionNo,text.trim()));
        }
        options.flush();
    }
    public Receipt submit(Long id,Submission input) {
        return submit(id,input,null);
    }
    public Receipt submit(Long id,Submission input,Long memberId) {return submit(id,input,memberId,null);}
    public Receipt submit(Long id,Submission input,Long memberId,String access) {
        // 與編輯／發布鎖同一份主檔；防止內容變更與併發重複送出。
        Quiz quiz=locked(id);query.requireAccess(id,access);LocalDate today=LocalDate.now(clock);
        if(query.isClosed(id))conflict("這份問卷已提前關閉，無法再送出作答。");
        if (!quiz.isPublished()) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"找不到這份問卷。");
        if (today.isBefore(quiz.getStartDate()) || today.isAfter(quiz.getEndDate())) conflict("這份問卷目前不開放填寫。");
        version(quiz,input.version());
        String email=input.email().trim().toLowerCase(Locale.ROOT);
        if (!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) bad("請填寫有效的電子郵件地址。");
        if (submissions.countEmail(id,email)>0 || (memberId!=null && submissions.countByQuizIdAndMemberId(id,memberId)>0)) conflict("這個 Email 或會員已經填寫過這份問卷，請勿重複送出。");
        var rows=questions.findByQuizIdOrderByQuestionNoAsc(id);
        Map<Long,Answer> supplied=new HashMap<>();
        Set<Long> validQuestions=new HashSet<>(rows.stream().map(Question::getId).toList());
        for (Answer answer:input.answers()) {
            if (!validQuestions.contains(answer.questionId()) || supplied.put(answer.questionId(),answer)!=null) bad("回答包含不存在或重複的題目。");
        }
        var opts=rows.isEmpty()?List.<QuestionOption>of():options.findByQuestionIdInOrderByOptionNoAsc(rows.stream().map(Question::getId).toList());
        List<QuizAnswerDetail> details=new ArrayList<>();
        // 全部答案先驗證，通過後才建立正式作答紀錄。
        for (Question q:rows) {
            Answer answer=supplied.get(q.getId());
            List<Long> selected=answer==null || answer.optionIds()==null?List.of():answer.optionIds();
            String text=answer==null || answer.text()==null?"":answer.text().trim();
            if (q.getType()==QuestionType.TEXT) {
                if (!selected.isEmpty()) bad("文字題不可包含選項。");
                if (q.isRequired() && text.isEmpty()) bad("請回答「"+q.getTitle()+"」。");
            } else {
                if (!text.isEmpty()) bad("選擇題不可包含文字回答。");
                if (q.isRequired() && selected.isEmpty()) bad("請回答「"+q.getTitle()+"」。");
                if (q.getType()==QuestionType.SINGLE && selected.size()>1) bad("單選題只能選擇一個選項。");
                Set<Long> allowed=new HashSet<>(opts.stream().filter(o->o.getQuestionId().equals(q.getId())).map(QuestionOption::getId).toList());
                if (new HashSet<>(selected).size()!=selected.size() || !allowed.containsAll(selected)) bad("回答含有重複或不屬於該題的選項。");
            }
        }
        var now=LocalDateTime.now(clock);
        QuizSubmission submission=new QuizSubmission(id,input.name().trim(),input.phone(),email,input.age(),now);
        submission.assignMember(memberId);submissions.saveAndFlush(submission);
        for (Question q:rows) {
            Answer answer=supplied.get(q.getId()); if (answer==null) continue;
            if (q.getType()==QuestionType.TEXT) {
                if (answer.text()!=null && !answer.text().trim().isEmpty()) details.add(new QuizAnswerDetail(submission.getId(),id,q.getId(),q.getType(),null,answer.text().trim()));
            } else if (answer.optionIds()!=null) for (Long option:answer.optionIds()) details.add(new QuizAnswerDetail(submission.getId(),id,q.getId(),q.getType(),option,null));
        }
        answers.saveAllAndFlush(details);return new Receipt(submission.getId(),id,now);
    }
    private Quiz locked(Long id) {
        if (id==null || id<=0) bad("問卷編號必須是正整數。");
        return quizzes.lockById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"找不到這份問卷。"));
    }
    private void editable(Quiz q) { if (query.isClosed(q.getId()) || (q.isPublished() && !LocalDate.now(clock).isBefore(q.getStartDate()))) conflict("問卷已開始或已結束，無法修改。"); }
    private void version(Quiz q,Long version) { if (version==null || version!=q.getVersion()) conflict("問卷內容已更新，請重新載入後確認。"); }
    private static void bad(String text) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST,text); }
    private static void conflict(String text) { throw new ResponseStatusException(HttpStatus.CONFLICT,text); }
}
