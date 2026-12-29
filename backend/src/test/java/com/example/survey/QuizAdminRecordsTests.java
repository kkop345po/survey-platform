package com.example.survey;

import com.example.survey.config.AdminAccessFilter;
import java.time.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import static org.junit.jupiter.api.Assertions.*;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest @ActiveProfiles("test") @Transactional
class QuizAdminRecordsTests {
    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate jdbc;
    @Autowired Clock clock;
    @Autowired AdminAccessFilter filter;
    MockMvc mvc;
    @BeforeEach void setup() {
        mvc=MockMvcBuilders.webAppContextSetup(context).addFilters(filter).build();
        quiz(7101,false,0,5);quiz(7102,true,2,7);quiz(7103,true,0,5);quiz(7104,true,-5,-1);quiz(7105,false,0,5);
        jdbc.update("insert into question(id,quiz_id,question_no,title,type,is_required) values(7201,7101,1,'草稿問題','SINGLE',1),(7202,7103,1,'喜歡的內容','MULTIPLE',1),(7203,7103,2,'建議','TEXT',0),(7204,7103,3,'未填題','TEXT',0)");
        jdbc.update("insert into question_option(id,question_id,option_no,option_text) values(7301,7201,1,'甲'),(7302,7201,2,'乙'),(7303,7202,1,'實作'),(7304,7202,2,'教材')");
        for(int i=0;i<12;i++) jdbc.update("insert into quiz_submission(id,quiz_id,name,phone,email,age,submit_time) values(?,7103,?,'0912345678',?,?,?)",7400+i,i==0?"100% 測試者":"測試者"+i,"person"+i+"@example.com",i==0?25:null,LocalDateTime.now(clock));
        jdbc.update("insert into quiz_answer_detail(id,submission_id,quiz_id,question_id,question_type,selected_option_id,answer_text) values(7501,7400,7103,7202,'MULTIPLE',7303,null),(7502,7400,7103,7202,'MULTIPLE',7304,null),(7503,7400,7103,7203,'TEXT',null,'希望多些實作')");
    }
    void quiz(long id,boolean published,int start,int end) {
        LocalDate today=LocalDate.now(clock);
        jdbc.update("insert into quiz(id,title,description,start_date,end_date,is_published,version,created_at,updated_at) values(?,?,?,?,?,?,0,?,?)",id,"管理驗證"+id,"說明",today.plusDays(start),today.plusDays(end),published?1:0,LocalDateTime.now(clock),LocalDateTime.now(clock));
    }
    String deletion(String items){return "{\"quizzes\":["+items+"]}";}
    @Test void batchDeleteRemovesDraftAndUpcomingWithChildren() throws Exception {
        mvc.perform(delete("/api/admin/quizzes").sessionAttr("survey.admin",true).header("X-Survey-Request","1").contentType("application/json").content(deletion("{\"id\":7101,\"version\":0},{\"id\":7102,\"version\":0}")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.deletedIds.length()").value(2));
        assertEquals(0,jdbc.queryForObject("select count(*) from quiz where id in (7101,7102)",Integer.class));
        assertEquals(0,jdbc.queryForObject("select count(*) from question where quiz_id=7101",Integer.class));
        assertEquals(0,jdbc.queryForObject("select count(*) from question_option where question_id=7201",Integer.class));
    }
    @Test void invalidBatchDeletesNothing() throws Exception {
        mvc.perform(delete("/api/admin/quizzes").sessionAttr("survey.admin",true).header("X-Survey-Request","1").contentType("application/json").content(deletion("{\"id\":7101,\"version\":0},{\"id\":7103,\"version\":0}"))).andExpect(status().isConflict());
        assertEquals(1,jdbc.queryForObject("select count(*) from quiz where id=7101",Integer.class));
        assertEquals(2,jdbc.queryForObject("select count(*) from question_option where question_id=7201",Integer.class));
    }
    @Test void singleDeleteRejectsStaleEndedAndAnsweredDraft() throws Exception {
        mvc.perform(delete("/api/admin/quizzes/7101").param("version","3").sessionAttr("survey.admin",true).header("X-Survey-Request","1")).andExpect(status().isConflict());
        mvc.perform(delete("/api/admin/quizzes/7104").param("version","0").sessionAttr("survey.admin",true).header("X-Survey-Request","1")).andExpect(status().isConflict());
        jdbc.update("insert into quiz_submission(id,quiz_id,name,phone,email,submit_time) values(7499,7105,'不可刪除','0912345678','kept@example.com',?)",LocalDateTime.now(clock));
        mvc.perform(delete("/api/admin/quizzes/7105").param("version","0").sessionAttr("survey.admin",true).header("X-Survey-Request","1")).andExpect(status().isConflict());
        mvc.perform(delete("/api/admin/quizzes/7101").param("version","0").sessionAttr("survey.admin",true).header("X-Survey-Request","1")).andExpect(status().isOk());
    }
    @Test void deleteRejectsEmptyDuplicateMissingAndUnversionedRequests() throws Exception {
        mvc.perform(delete("/api/admin/quizzes").sessionAttr("survey.admin",true).header("X-Survey-Request","1").contentType("application/json").content(deletion(""))).andExpect(status().isBadRequest());
        mvc.perform(delete("/api/admin/quizzes").sessionAttr("survey.admin",true).header("X-Survey-Request","1").contentType("application/json").content(deletion("{\"id\":7101,\"version\":0},{\"id\":7101,\"version\":0}"))).andExpect(status().isBadRequest());
        mvc.perform(delete("/api/admin/quizzes/999999").param("version","0").sessionAttr("survey.admin",true).header("X-Survey-Request","1")).andExpect(status().isNotFound());
        mvc.perform(delete("/api/admin/quizzes/7101").sessionAttr("survey.admin",true).header("X-Survey-Request","1")).andExpect(status().isBadRequest());
    }
    @Test void responseListPaginatesAndDoesNotReturnAnswerOrPhone() throws Exception {
        mvc.perform(get("/api/admin/quizzes/7103/submissions").sessionAttr("survey.admin",true))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(12)).andExpect(jsonPath("$.data.content.length()").value(10)).andExpect(jsonPath("$.data.content[0].id").value(7411))
            .andExpect(content().string(not(containsString("0912345678")))).andExpect(content().string(not(containsString("希望多些實作"))));
        mvc.perform(get("/api/admin/quizzes/7103/submissions").param("page","1").sessionAttr("survey.admin",true)).andExpect(jsonPath("$.data.content.length()").value(2));
        mvc.perform(get("/api/admin/quizzes/7104/submissions").sessionAttr("survey.admin",true)).andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(0));
    }
    @Test void searchesLiteralKeywordAndRejectsBadPagination() throws Exception {
        mvc.perform(get("/api/admin/quizzes/7103/submissions").param("keyword","%").sessionAttr("survey.admin",true)).andExpect(jsonPath("$.data.totalElements").value(1));
        mvc.perform(get("/api/admin/quizzes/7103/submissions").param("keyword","PERSON11@").sessionAttr("survey.admin",true)).andExpect(jsonPath("$.data.content[0].id").value(7411));
        mvc.perform(get("/api/admin/quizzes/7103/submissions").param("page","-1").sessionAttr("survey.admin",true)).andExpect(status().isBadRequest());
        mvc.perform(get("/api/admin/quizzes/7103/submissions").param("size","101").sessionAttr("survey.admin",true)).andExpect(status().isBadRequest());
        mvc.perform(get("/api/admin/quizzes/7103/submissions").param("keyword","x".repeat(255)).sessionAttr("survey.admin",true)).andExpect(status().isBadRequest());
    }
    @Test void detailReturnsRespondentAndOnlySelectedAnswersFromCorrectQuiz() throws Exception {
        mvc.perform(get("/api/admin/quizzes/7103/submissions/7400").sessionAttr("survey.admin",true))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.surveyId").value(7103)).andExpect(jsonPath("$.data.respondent.phone").value("0912345678")).andExpect(jsonPath("$.data.respondent.age").value(25))
            .andExpect(jsonPath("$.data.answers.7202").value("7303;7304")).andExpect(jsonPath("$.data.answers.7203").value("希望多些實作"));
        mvc.perform(get("/api/admin/quizzes/7104/submissions/7400").sessionAttr("survey.admin",true)).andExpect(status().isNotFound());
        mvc.perform(get("/api/admin/quizzes/7103/submissions/99999").sessionAttr("survey.admin",true)).andExpect(status().isNotFound());
    }
    @Test void privateEndpointsRequireLoginAndPublishedStartedQuiz() throws Exception {
        mvc.perform(get("/api/admin/quizzes/7103/submissions")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/quizzes/7103/submissions/7400")).andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/admin/quizzes/7101").param("version","0").header("X-Survey-Request","1")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/quizzes/7101/submissions").sessionAttr("survey.admin",true)).andExpect(status().isConflict());
        mvc.perform(get("/api/admin/quizzes/7102/submissions").sessionAttr("survey.admin",true)).andExpect(status().isConflict());
        mvc.perform(get("/api/admin/quizzes/999999/submissions").sessionAttr("survey.admin",true)).andExpect(status().isNotFound());
    }
}
