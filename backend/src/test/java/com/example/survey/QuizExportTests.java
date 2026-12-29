package com.example.survey;

import com.example.survey.config.AdminAccessFilter;
import java.nio.charset.StandardCharsets;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest @ActiveProfiles("test") @Transactional
class QuizExportTests {
    @Autowired WebApplicationContext context; @Autowired JdbcTemplate jdbc;
    @Autowired Clock clock; @Autowired AdminAccessFilter filter;
    MockMvc mvc;
    @BeforeEach void setup(){
        mvc=MockMvcBuilders.webAppContextSetup(context).addFilters(filter).build();
        LocalDate today=LocalDate.now(clock);
        for(int i=0;i<3;i++)jdbc.update("insert into quiz(id,title,description,start_date,end_date,is_published,version,created_at,updated_at) values(?,?,?,?,?,?,0,?,?)",
            8200+i,"匯出測試"+i,"說明",today.plusDays(i==2?2:-5),today.plusDays(i==2?5:-1),i==1?0:1,LocalDateTime.now(clock),LocalDateTime.now(clock));
        jdbc.update("insert into question(id,quiz_id,question_no,title,type,is_required) values(8210,8200,1,'喜歡內容','MULTIPLE',1),(8211,8200,2,'建議','TEXT',0),(8212,8200,3,'選填','TEXT',0)");
        jdbc.update("insert into question_option(id,question_id,option_no,option_text) values(8220,8210,1,'實作'),(8221,8210,2,'教材')");
        for(int i=0;i<12;i++)jdbc.update("insert into quiz_submission(id,quiz_id,name,phone,email,age,submit_time) values(?,8200,?,'0900000000',?,?,?)",
            8300+i,i==0?"100% 填答者":"填答者"+i,"export"+i+"@example.com",i==0?25:null,LocalDateTime.now(clock).minusDays(2));
        jdbc.update("insert into quiz_answer_detail(id,submission_id,quiz_id,question_id,question_type,selected_option_id,answer_text) values(8400,8300,8200,8210,'MULTIPLE',8220,null),(8401,8300,8200,8210,'MULTIPLE',8221,null),(8402,8300,8200,8211,'TEXT',null,?)","=SUM(1,2)\n\"引用\"");
    }
    String csv(boolean identity,String keyword)throws Exception{
        var response=mvc.perform(get("/api/admin/quizzes/8200/submissions/export").sessionAttr("survey.admin",true)
            .param("includeIdentity",String.valueOf(identity)).param("keyword",keyword)).andExpect(status().isOk())
            .andExpect(header().string("Cache-Control","no-store")).andExpect(content().contentType("text/csv;charset=UTF-8")).andReturn().getResponse();
        assertTrue(response.getHeader("Content-Disposition").contains("attachment"));
        return new String(response.getContentAsByteArray(),StandardCharsets.UTF_8);
    }
    @Test void exportsAllPagesAndHumanReadableAnswersWithBom()throws Exception{
        String csv=csv(false,"");assertTrue(csv.startsWith("\uFEFF"));
        assertTrue(csv.contains("\"8311\"")&&csv.contains("\"8300\""));
        assertTrue(csv.indexOf("\"8311\"")<csv.indexOf("\"8300\""));
        assertTrue(csv.contains("實作；教材"));assertTrue(csv.contains("未填寫"));
        assertFalse(csv.contains("export0@example.com"));assertFalse(csv.contains("0900000000"));
        assertFalse(csv.contains("\"姓名\""));
    }
    @Test void identityIsExplicitAndLiteralSearchDoesNotExpandWildcards()throws Exception{
        String csv=csv(true,"%");assertTrue(csv.contains("100% 填答者"));assertTrue(csv.contains("export0@example.com"));
        assertTrue(csv.contains("0900000000"));assertTrue(csv.contains("\"25\""));assertFalse(csv.contains("export1@example.com"));
        assertTrue(csv(true,"EXPORT11@").contains("export11@example.com"));
    }
    @Test void escapesQuotesNewlinesAndSpreadsheetFormulas()throws Exception{
        String csv=csv(false,"export0@");assertTrue(csv.contains("\"'=SUM(1,2)\n\"\"引用\"\"\""));
        assertEquals(12,jdbc.queryForObject("select count(*) from quiz_submission where quiz_id=8200",Integer.class));
    }
    @Test void emptyResultStillExportsHeaderWithoutOtherResponses()throws Exception{
        String csv=csv(false,"不存在");assertEquals(1,csv.lines().count());assertTrue(csv.contains("喜歡內容"));assertFalse(csv.contains("8300"));
    }
    @Test void privateExportRejectsAnonymousDraftFutureAndInvalidFilters()throws Exception{
        mvc.perform(get("/api/admin/quizzes/8200/submissions/export")).andExpect(status().isUnauthorized());
        for(long id:new long[]{8201,8202})mvc.perform(get("/api/admin/quizzes/"+id+"/submissions/export").sessionAttr("survey.admin",true)).andExpect(status().isConflict());
        mvc.perform(get("/api/admin/quizzes/999999/submissions/export").sessionAttr("survey.admin",true)).andExpect(status().isNotFound());
        mvc.perform(get("/api/admin/quizzes/8200/submissions/export").param("keyword","x".repeat(255)).sessionAttr("survey.admin",true)).andExpect(status().isBadRequest());
    }
    @Test void regularMemberCannotExportPrivateRecords()throws Exception{
        var registered=mvc.perform(post("/api/member/register").header("X-Survey-Request","1").contentType("application/json")
            .content("{\"name\":\"一般會員\",\"phone\":\"0900000000\",\"email\":\"export-member@example.com\",\"password\":\"Example12345\"}"))
            .andExpect(status().isCreated()).andReturn();
        var session=(org.springframework.mock.web.MockHttpSession)registered.getRequest().getSession(false);
        mvc.perform(get("/api/admin/quizzes/8200/submissions/export").session(session)).andExpect(status().isUnauthorized());
    }
    @Test void refusesOversizedExportInsteadOfSilentlyTruncating()throws Exception{
        java.util.List<Object[]> rows=new java.util.ArrayList<>();
        for(int i=0;i<4989;i++)rows.add(new Object[]{8500+i,"大量測試","bulk-"+i+"@example.com",LocalDateTime.now(clock)});
        jdbc.batchUpdate("insert into quiz_submission(id,quiz_id,name,phone,email,submit_time) values(?,8200,?,'0900000000',?,?)",rows);
        mvc.perform(get("/api/admin/quizzes/8200/submissions/export").sessionAttr("survey.admin",true))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("5,000")));
        assertEquals(5001,jdbc.queryForObject("select count(*) from quiz_submission where quiz_id=8200",Integer.class));
    }
}
