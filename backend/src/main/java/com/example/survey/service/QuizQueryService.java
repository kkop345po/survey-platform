package com.example.survey.service;

import com.example.survey.dto.QuizViews.*;
import com.example.survey.entity.*;
import com.example.survey.repository.*;
import java.time.Clock;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class QuizQueryService {
    private final QuizRepository quizzes;
    private final QuestionRepository questions;
    private final QuestionOptionRepository options;
    private final QuizSubmissionRepository submissions;
    private final QuizAnswerDetailRepository answers;
    private final Clock clock;
    private final MemberQuizRepository memberQuizzes;

    public QuizQueryService(QuizRepository quizzes, QuestionRepository questions, QuestionOptionRepository options,
            QuizSubmissionRepository submissions, QuizAnswerDetailRepository answers, Clock clock,MemberQuizRepository memberQuizzes) {
        this.quizzes = quizzes; this.questions = questions; this.options = options;
        this.submissions = submissions; this.answers = answers; this.clock = clock;this.memberQuizzes=memberQuizzes;
    }

    public PageResult<Summary> search(String keyword, LocalDate startDate, LocalDate endDate, int page, int size) {
        return search(keyword,startDate,endDate,page,size,false);
    }
    public PageResult<Summary> search(String keyword, LocalDate startDate, LocalDate endDate, int page, int size, boolean admin) {
        if (page < 0 || size < 1 || size > 100) badRequest("頁碼須從 0 開始，每頁筆數須為 1 至 100。");
        if (keyword.length() > 120) badRequest("搜尋文字不可超過 120 字。");
        if (startDate != null && endDate != null && endDate.isBefore(startDate)) badRequest("結束日期不可早於開始日期。");
        String escaped = keyword.trim().toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        var result = quizzes.findAll((root, query, cb) -> {
            List<Predicate> conditions = new ArrayList<>();
            if (!admin) {
                conditions.add(cb.isTrue(root.get("published")));
                var hidden=query.subquery(Long.class);var access=hidden.from(MemberQuiz.class);
                hidden.select(access.get("quizId")).where(cb.equal(access.get("quizId"),root.get("id")),cb.equal(access.get("visibility"),"UNLISTED"));
                conditions.add(cb.not(cb.exists(hidden)));
            }
            if (!escaped.isEmpty()) conditions.add(cb.like(cb.lower(root.get("title")), "%" + escaped + "%", '\\'));
            if (startDate != null) conditions.add(cb.greaterThanOrEqualTo(root.get("startDate"), startDate));
            if (endDate != null) conditions.add(cb.lessThanOrEqualTo(root.get("endDate"), endDate));
            return cb.and(conditions.toArray(Predicate[]::new));
        }, PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "id")));
        List<Long> ids = result.getContent().stream().map(Quiz::getId).toList();
        Map<Long, Long> questionCounts = ids.isEmpty() ? Map.of() : questions.countByQuizIds(ids).stream().collect(Collectors.toMap(QuestionRepository.CountByQuiz::getQuizId, QuestionRepository.CountByQuiz::getTotal));
        Map<Long, Long> responseCounts = ids.isEmpty() ? Map.of() : submissions.countByQuizIds(ids).stream().collect(Collectors.toMap(QuestionRepository.CountByQuiz::getQuizId, QuestionRepository.CountByQuiz::getTotal));
        var content = result.getContent().stream().map(q -> new Summary(q.getId(), q.getTitle(), q.getDescription(), q.getStartDate(), q.getEndDate(), q.isPublished(), q.getVersion(), q.getUpdatedAt(), status(q), questionCounts.getOrDefault(q.getId(), 0L), responseCounts.getOrDefault(q.getId(), 0L))).toList();
        return new PageResult<>(content, page, size, result.getTotalElements(), result.getTotalPages());
    }

    public Detail detail(Long id) {
        return detail(id,false);
    }
    public Detail detail(Long id, boolean admin) {
        Quiz quiz = admin ? quizzes.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"找不到這份問卷。")) : publishedQuiz(id);
        return new Detail(quiz.getId(), quiz.getTitle(), quiz.getDescription(), quiz.getStartDate(), quiz.getEndDate(), quiz.isPublished(), quiz.getVersion(), quiz.getUpdatedAt(), status(quiz), questionViews(id));
    }

    public Statistics statistics(Long id) {return statistics(id,false);}
    public Statistics statistics(Long id,boolean privileged) {
        Quiz quiz = privileged ? quizzes.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"找不到這份問卷。")) : publishedQuiz(id);
        if ("尚未開始".equals(status(quiz))) throw new ResponseStatusException(HttpStatus.CONFLICT, "問卷尚未開始，統計尚未開放。");
        Map<Long, Long> answered = answers.countAnswered(id).stream().collect(Collectors.toMap(QuizAnswerDetailRepository.AnsweredCount::getQuestionId, QuizAnswerDetailRepository.AnsweredCount::getTotal));
        Map<Long, Map<Long, Long>> selected = new HashMap<>();
        answers.countOptions(id).forEach(c -> selected.computeIfAbsent(c.getQuestionId(), ignored -> new HashMap<>()).put(c.getOptionId(), c.getTotal()));
        Map<Long, List<String>> texts = answers.findByQuizIdAndQuestionTypeOrderByIdDesc(id, QuestionType.TEXT).stream().collect(Collectors.groupingBy(QuizAnswerDetail::getQuestionId, Collectors.mapping(QuizAnswerDetail::getAnswerText, Collectors.toList())));
        var result = questionViews(id).stream().map(q -> new QuestionStatistics(q.id(), answered.getOrDefault(q.id(), 0L), q.options().stream().map(o -> new OptionStatistics(o.id(), selected.getOrDefault(q.id(), Map.of()).getOrDefault(o.id(), 0L))).toList(), texts.getOrDefault(q.id(), List.of()))).toList();
        return new Statistics(id, submissions.countByQuizId(id), result);
    }

    private List<QuestionView> questionViews(Long id) {
        List<Question> rows = questions.findByQuizIdOrderByQuestionNoAsc(id);
        List<Long> ids = rows.stream().map(Question::getId).toList();
        Map<Long, List<QuestionOption>> grouped = ids.isEmpty() ? Map.of() : options.findByQuestionIdInOrderByOptionNoAsc(ids).stream().collect(Collectors.groupingBy(QuestionOption::getQuestionId));
        return rows.stream().map(q -> new QuestionView(q.getId(), q.getQuestionNo(), q.getTitle(), q.getType().name(), q.isRequired(), grouped.getOrDefault(q.getId(), List.of()).stream().map(o -> new OptionView(o.getId(), o.getOptionNo(), o.getOptionText())).toList())).toList();
    }

    public void requireAccess(Long id,String token){
        if(id==null||id<=0)badRequest("問卷編號必須是正整數。");
        var access=memberQuizzes.findById(id);
        if(access.isPresent()&&"UNLISTED".equals(access.get().getVisibility())&&!access.get().getShareToken().equals(token))throw new ResponseStatusException(HttpStatus.NOT_FOUND,"找不到這份問卷，或問卷尚未發布。");
    }
    public boolean isClosed(Long id){return memberQuizzes.findById(id).map(q->q.getClosedAt()!=null).orElse(false);}
    public Detail sharedDetail(Long id,String token){
        requireAccess(id,token);
        quizzes.findByIdAndPublishedTrue(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"找不到這份問卷，或問卷尚未發布。"));
        return detail(id,true);
    }
    private Quiz publishedQuiz(Long id) {
        requireAccess(id,null);
        if (id == null || id <= 0) badRequest("問卷編號必須是正整數。");
        return quizzes.findByIdAndPublishedTrue(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "找不到這份問卷，或問卷尚未發布。"));
    }

    private String status(Quiz quiz) {
        if (!quiz.isPublished()) return "未發佈";
        if (isClosed(quiz.getId())) return "已結束";
        LocalDate today = LocalDate.now(clock);
        if (today.isBefore(quiz.getStartDate())) return "尚未開始";
        return today.isAfter(quiz.getEndDate()) ? "已結束" : "進行中";
    }

    private static void badRequest(String message) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
}
