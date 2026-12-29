package com.example.survey;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class QuizQueryIntegrationTests {
    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate jdbc;
    @Autowired Clock clock;
    MockMvc mvc;
    LocalDate today;

    @BeforeEach
    void fixtures() {
        mvc = MockMvcBuilders.webAppContextSetup(context).build(); today = LocalDate.now(clock);
        quiz(1001,"課程滿意度調查",-3,3,1); quiz(1002,"不應公開的草稿",0,5,0);
        quiz(1003,"未來活動",1,10,1); quiz(1004,"100% 實作問卷",-10,-1,1);
        jdbc.update("INSERT INTO question(id,quiz_id,question_no,title,type,is_required) VALUES(2001,1001,2,'喜歡哪些內容','MULTIPLE',1),(2002,1001,1,'整體感受','SINGLE',1),(2003,1001,3,'其他建議','TEXT',0)");
        jdbc.update("INSERT INTO question_option(id,question_id,option_no,option_text) VALUES(3002,2002,2,'普通'),(3001,2002,1,'滿意'),(3003,2001,1,'實作'),(3004,2001,2,'教材')");
        jdbc.update("INSERT INTO quiz_submission(id,quiz_id,name,phone,email,age,submit_time) VALUES(4001,1001,'不可公開姓名','0912345678','private@example.com',25,CURRENT_TIMESTAMP),(4002,1001,'另一位填寫者','0987654321','other@example.com',NULL,CURRENT_TIMESTAMP)");
        jdbc.update("INSERT INTO quiz_answer_detail(id,submission_id,quiz_id,question_id,question_type,selected_option_id,answer_text) VALUES(5001,4001,1001,2002,'SINGLE',3001,NULL),(5002,4002,1001,2002,'SINGLE',3002,NULL),(5003,4001,1001,2001,'MULTIPLE',3003,NULL),(5004,4001,1001,2001,'MULTIPLE',3004,NULL),(5005,4002,1001,2001,'MULTIPLE',3003,NULL),(5006,4001,1001,2003,'TEXT',NULL,'希望增加範例')");
    }
    void quiz(long id,String title,int start,int end,int published) {
        jdbc.update("INSERT INTO quiz(id,title,description,start_date,end_date,is_published,version,created_at,updated_at) VALUES(?,?,?,?,?,?,0,?,?)",id,title,"問卷說明",today.plusDays(start),today.plusDays(end),published,LocalDateTime.now(clock),LocalDateTime.now(clock));
    }
    @Test void listHidesDraftsAndIncludesAccurateCountsWithoutPersonalData() throws Exception {
        mvc.perform(get("/api/quizzes"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(3))
            .andExpect(jsonPath("$.data.content[2].id").value(1001))
            .andExpect(jsonPath("$.data.content[2].questionCount").value(3))
            .andExpect(jsonPath("$.data.content[2].submissionCount").value(2))
            .andExpect(content().string(not(containsString("private@example.com"))))
            .andExpect(content().string(not(containsString("不應公開的草稿"))));
    }
    @Test void literalKeywordAndDatesCombineCorrectly() throws Exception {
        mvc.perform(get("/api/quizzes").param("keyword","課程").param("startDate",today.minusDays(3).toString()).param("endDate",today.plusDays(3).toString()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(1));
        mvc.perform(get("/api/quizzes").param("keyword","%"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(1));
        mvc.perform(get("/api/quizzes").param("keyword","' OR 1=1 --"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(0));
    }
    @Test void paginationIsStableAndSupportsEmptyPages() throws Exception {
        mvc.perform(get("/api/quizzes").param("page","0").param("size","2"))
            .andExpect(jsonPath("$.data.totalPages").value(2)).andExpect(jsonPath("$.data.content[0].id").value(1004));
        mvc.perform(get("/api/quizzes").param("page","1").param("size","2"))
            .andExpect(jsonPath("$.data.content.length()").value(1)).andExpect(jsonPath("$.data.content[0].id").value(1001));
        mvc.perform(get("/api/quizzes").param("page","9"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.content").isEmpty());
    }
    @Test void detailOrdersQuestionsAndOptions() throws Exception {
        mvc.perform(get("/api/quizzes/1001"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.isPublished").value(true))
            .andExpect(jsonPath("$.data.questions[0].id").value(2002))
            .andExpect(jsonPath("$.data.questions[0].type").value("SINGLE"))
            .andExpect(jsonPath("$.data.questions[0].isRequired").value(true))
            .andExpect(jsonPath("$.data.questions[0].options[0].id").value(3001))
            .andExpect(jsonPath("$.data.questions[1].id").value(2001));
    }
    @Test void unpublishedAndMissingDetailsAreNotExposed() throws Exception {
        mvc.perform(get("/api/quizzes/1002")).andExpect(status().isNotFound()).andExpect(jsonPath("$.success").value(false));
        mvc.perform(get("/api/quizzes/99999")).andExpect(status().isNotFound());
    }
    @Test void invalidSearchInputsAreBadRequests() throws Exception {
        mvc.perform(get("/api/quizzes").param("page","-1")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/quizzes").param("size","101")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/quizzes").param("startDate","not-a-date")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/quizzes").param("startDate",today.plusDays(1).toString()).param("endDate",today.toString())).andExpect(status().isBadRequest());
        mvc.perform(get("/api/quizzes/abc")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/quizzes/0")).andExpect(status().isBadRequest());
        mvc.perform(post("/api/quizzes")).andExpect(status().isMethodNotAllowed());
    }
    @Test void statisticsUseDistinctRespondentsForMultipleChoiceAndExposeNoIdentity() throws Exception {
        mvc.perform(get("/api/quizzes/1001/statistics"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.submissionCount").value(2))
            .andExpect(jsonPath("$.data.questions[1].answeredCount").value(2))
            .andExpect(jsonPath("$.data.questions[1].options[0].selectCount").value(2))
            .andExpect(jsonPath("$.data.questions[1].options[1].selectCount").value(1))
            .andExpect(jsonPath("$.data.questions[2].textAnswers[0]").value("希望增加範例"))
            .andExpect(content().string(not(containsString("private@example.com"))))
            .andExpect(content().string(not(containsString("不可公開姓名"))));
    }
    @Test void futureStatisticsAreBlockedAndEndedEmptyResultsAreValid() throws Exception {
        mvc.perform(get("/api/quizzes/1003/statistics")).andExpect(status().isConflict());
        mvc.perform(get("/api/quizzes/1004/statistics")).andExpect(status().isOk()).andExpect(jsonPath("$.data.submissionCount").value(0));
    }
    @Test void bothStartAndEndDatesIncludeToday() throws Exception {
        quiz(1005,"只有今天",0,0,1);
        mvc.perform(get("/api/quizzes/1005")).andExpect(jsonPath("$.data.status").value("進行中"));
    }
}
