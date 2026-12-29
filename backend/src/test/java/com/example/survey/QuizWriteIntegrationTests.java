package com.example.survey;

import java.time.Clock;
import java.time.LocalDate;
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
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class QuizWriteIntegrationTests {
    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate jdbc;
    @Autowired Clock clock;
    @Autowired jakarta.persistence.EntityManager entities;
    MockMvc mvc;
    String today;
    @BeforeEach void setup() { mvc=MockMvcBuilders.webAppContextSetup(context).build(); today=LocalDate.now(clock).toString(); }
    String body(boolean published, Long version) {
        return """
            {"title":"寫入驗證問卷","description":"問卷說明","startDate":"DATE","endDate":"DATE","published":PUBLISHED,"version":VERSION,
             "questions":[{"title":"單選","type":"SINGLE","required":true,"options":["甲","乙"]},
              {"title":"複選","type":"MULTIPLE","required":true,"options":["甲","乙"]},
              {"title":"建議","type":"TEXT","required":false,"options":[]}]}
            """.replace("DATE",today).replace("PUBLISHED",String.valueOf(published)).replace("VERSION",String.valueOf(version));
    }
    long create(boolean published) throws Exception {
        mvc.perform(post("/api/admin/quizzes").sessionAttr("survey.admin",true).header("X-Survey-Request","1").contentType("application/json").content(body(published,null)))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.data.questions.length()").value(3));
        return jdbc.queryForObject("select max(id) from quiz",Long.class);
    }
    @Test void savesDraftAndPublishesAtomically() throws Exception {
        long id=create(false);
        mvc.perform(get("/api/quizzes/"+id)).andExpect(status().isNotFound());
        mvc.perform(get("/api/admin/quizzes/"+id).sessionAttr("survey.admin",true)).andExpect(status().isOk()).andExpect(jsonPath("$.data.isPublished").value(false));
        mvc.perform(put("/api/admin/quizzes/"+id).sessionAttr("survey.admin",true).header("X-Survey-Request","1").contentType("application/json").content(body(false,0L)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.version").value(1));
        mvc.perform(post("/api/admin/quizzes/"+id+"/publish").sessionAttr("survey.admin",true).header("X-Survey-Request","1").contentType("application/json").content("{\"version\":1}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.isPublished").value(true));
        mvc.perform(get("/api/quizzes/"+id)).andExpect(status().isOk());
        assertEquals(3,jdbc.queryForObject("select count(*) from question where quiz_id=?",Integer.class,id));
        assertEquals(4,jdbc.queryForObject("select count(*) from question_option",Integer.class));
    }
    @Test void badQuestionRollsBackEntireCreation() throws Exception {
        int before=jdbc.queryForObject("select count(*) from quiz",Integer.class);
        mvc.perform(post("/api/admin/quizzes").sessionAttr("survey.admin",true).header("X-Survey-Request","1").contentType("application/json").content(body(false,null).replace("[\"甲\",\"乙\"]","[\"甲\",\"甲\"]")))
            .andExpect(status().isBadRequest());
        assertEquals(before,jdbc.queryForObject("select count(*) from quiz",Integer.class));
    }
    @Test void rejectsStaleVersionAndStartedEdit() throws Exception {
        long id=create(false);
        mvc.perform(put("/api/admin/quizzes/"+id).sessionAttr("survey.admin",true).header("X-Survey-Request","1").contentType("application/json").content(body(false,8L))).andExpect(status().isConflict());
        mvc.perform(post("/api/admin/quizzes/"+id+"/publish").sessionAttr("survey.admin",true).header("X-Survey-Request","1").contentType("application/json").content("{\"version\":0}")) .andExpect(status().isOk());
        mvc.perform(put("/api/admin/quizzes/"+id).sessionAttr("survey.admin",true).header("X-Survey-Request","1").contentType("application/json").content(body(false,1L))).andExpect(status().isConflict());
    }
    String submission(long id,String email) {
        var qs=jdbc.queryForList("select id from question where quiz_id=? order by question_no",Long.class,id);
        long a=jdbc.queryForObject("select min(id) from question_option where question_id=?",Long.class,qs.get(0));
        var bs=jdbc.queryForList("select id from question_option where question_id=? order by option_no",Long.class,qs.get(1));
        return "{\"version\":0,\"name\":\"測試填答者\",\"phone\":\"0912345678\",\"email\":\""+email+"\",\"age\":null,\"answers\":[{\"questionId\":"+qs.get(0)+",\"optionIds\":["+a+"]},{\"questionId\":"+qs.get(1)+",\"optionIds\":"+bs+"},{\"questionId\":"+qs.get(2)+",\"text\":\"很棒\"}]}";
    }
    @Test void submitsAllAnswerTypesAndRejectsNormalizedDuplicate() throws Exception {
        long id=create(true);String payload=submission(id," Person@Example.com ");
        mvc.perform(post("/api/quizzes/"+id+"/submissions").header("X-Survey-Request","1").contentType("application/json").content(payload)).andExpect(status().isCreated()).andExpect(jsonPath("$.data.submissionId").isNumber());
        assertEquals(1,jdbc.queryForObject("select count(*) from quiz_submission where quiz_id=?",Integer.class,id));
        assertEquals(4,jdbc.queryForObject("select count(*) from quiz_answer_detail where quiz_id=?",Integer.class,id));
        mvc.perform(post("/api/quizzes/"+id+"/submissions").header("X-Survey-Request","1").contentType("application/json").content(submission(id,"person@example.com"))).andExpect(status().isConflict());
        mvc.perform(get("/api/quizzes/"+id+"/statistics")).andExpect(jsonPath("$.data.submissionCount").value(1)).andExpect(jsonPath("$.data.questions[1].answeredCount").value(1));
    }
    @Test void rejectsMissingRequiredForeignOptionAndClosedQuizWithoutPartialRows() throws Exception {
        long id=create(true);String payload=submission(id,"person@example.com");
        mvc.perform(post("/api/quizzes/"+id+"/submissions").header("X-Survey-Request","1").contentType("application/json").content(payload.replaceFirst("\\\"optionIds\\\":\\[[0-9]+\\]","\"optionIds\":[999999]"))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/quizzes/"+id+"/submissions").header("X-Survey-Request","1").contentType("application/json").content(payload.replaceAll("\\\"answers\\\":\\[.*]","\"answers\":[]"))).andExpect(status().isBadRequest());
        jdbc.update("update quiz set end_date=? where id=?",LocalDate.now(clock).minusDays(1),id);
        entities.clear();
        mvc.perform(post("/api/quizzes/"+id+"/submissions").header("X-Survey-Request","1").contentType("application/json").content(payload)).andExpect(status().isConflict());
        assertEquals(0,jdbc.queryForObject("select count(*) from quiz_submission where quiz_id=?",Integer.class,id));
    }
}
