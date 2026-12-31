package com.example.survey;
import com.example.survey.config.AdminAccessFilter;
import com.jayway.jsonpath.JsonPath;
import java.time.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import static org.junit.jupiter.api.Assertions.*;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest @ActiveProfiles("test") @Transactional
class MemberFeaturesTests {
    @Autowired WebApplicationContext context;@Autowired AdminAccessFilter filter;@Autowired JdbcTemplate jdbc;@Autowired Clock clock;
    MockMvc mvc;
    static final String PASSWORD="TestPassword123!";
    @BeforeEach void setup(){mvc=MockMvcBuilders.webAppContextSetup(context).addFilters(filter).build();LocalDate today=LocalDate.now(clock);
        jdbc.update("insert into quiz(id,title,description,start_date,end_date,is_published,version,created_at,updated_at) values(85001,'會員問卷','說明',?,?,1,0,?,?)",today,today.plusDays(5),LocalDateTime.now(clock),LocalDateTime.now(clock));
        jdbc.update("insert into question(id,quiz_id,question_no,title,type,is_required) values(85002,85001,1,'建議','TEXT',1)");
    }
    String registration(String email){return "{\"name\":\"會員測試\",\"phone\":\"0912345678\",\"email\":\""+email+"\",\"password\":\""+PASSWORD+"\",\"role\":\"ADMIN\"}";}
    MockHttpSession register(String email)throws Exception{return (MockHttpSession)mvc.perform(post("/api/member/register").header("X-Survey-Request","1").contentType("application/json").content(registration(email))).andExpect(status().isCreated()).andExpect(jsonPath("$.data.role").value("MEMBER")).andExpect(jsonPath("$.data.passwordHash").doesNotExist()).andReturn().getRequest().getSession(false);}
    MockHttpSession login(String email,String password)throws Exception{return (MockHttpSession)mvc.perform(post("/api/member/session").header("X-Survey-Request","1").contentType("application/json").content("{\"email\":\""+email+"\",\"password\":\""+password+"\"}")).andExpect(status().isOk()).andReturn().getRequest().getSession(false);}
    String answer(String email){return "{\"version\":0,\"name\":\"填答快照\",\"phone\":\"0912345678\",\"email\":\""+email+"\",\"age\":null,\"answers\":[{\"questionId\":85002,\"text\":\"會員回答\"}]}";}
    @Test void registrationNormalizesEmailHashesPasswordAndNeverGrantsAdmin()throws Exception{
        var session=register(" Person@Example.com ");
        String hash=jdbc.queryForObject("select password_hash from member_account where email='person@example.com'",String.class);
        assertNotEquals(PASSWORD,hash);assertTrue(hash.startsWith("$2"));
        mvc.perform(get("/api/member/profile").session(session)).andExpect(status().isOk()).andExpect(jsonPath("$.data.email").value("person@example.com"));
        mvc.perform(get("/api/admin/quizzes").session(session)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/member/register").header("X-Survey-Request","1").contentType("application/json").content(registration("PERSON@example.com"))).andExpect(status().isConflict());
    }
    @Test void invalidRegistrationAndCredentialsAreRejected()throws Exception{
        mvc.perform(post("/api/member/register").header("X-Survey-Request","1").contentType("application/json").content(registration("bad-email"))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/member/register").header("X-Survey-Request","1").contentType("application/json").content(registration("valid@example.com").replace(PASSWORD,"short"))).andExpect(status().isBadRequest());
        register("member@example.com");
        mvc.perform(post("/api/member/session").header("X-Survey-Request","1").contentType("application/json").content("{\"email\":\"member@example.com\",\"password\":\"wrong-pass\"}")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/admin/session/password").header("X-Survey-Request","1").contentType("application/json").content("{\"email\":\"member@example.com\",\"password\":\""+PASSWORD+"\"}")).andExpect(status().isUnauthorized());
    }
    @Test void newPasswordsRejectChineseWithoutChangingExistingCredentials()throws Exception{
        mvc.perform(post("/api/member/register").header("X-Survey-Request","1").contentType("application/json").content(registration("chinese@example.com").replace(PASSWORD,"測試中文密碼不得使用"))).andExpect(status().isBadRequest());
        var member=register("ascii@example.com");
        mvc.perform(put("/api/member/profile").session(member).header("X-Survey-Request","1").contentType("application/json").content("{\"name\":\"姓名\",\"phone\":\"0900000000\",\"version\":0,\"currentPassword\":\""+PASSWORD+"\",\"newPassword\":\"測試中文密碼不得使用\"}")).andExpect(status().isBadRequest());
        login("ascii@example.com",PASSWORD);
        assertEquals(0,jdbc.queryForObject("select version from member_account where email='ascii@example.com'",Integer.class));
    }
    @Test void historyIsBoundToMemberIdAndForeignDetailIsHidden()throws Exception{
        var owner=register("owner@example.com");var other=register("other@example.com");
        var result=mvc.perform(post("/api/quizzes/85001/submissions").session(owner).header("X-Survey-Request","1").contentType("application/json").content(answer("owner@example.com"))).andExpect(status().isCreated()).andReturn();
        long id=JsonPath.parse(result.getResponse().getContentAsString()).read("$.data.submissionId",Long.class);
        mvc.perform(get("/api/member/submissions").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(1)).andExpect(jsonPath("$.data.content[0].title").value("會員問卷"));
        mvc.perform(get("/api/member/submissions/"+id).session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.data.response.answers.85002").value("會員回答"));
        mvc.perform(get("/api/member/submissions/"+id).session(other)).andExpect(status().isNotFound());
        mvc.perform(get("/api/member/submissions").session(other)).andExpect(jsonPath("$.data.totalElements").value(0));
        mvc.perform(get("/api/member/submissions")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/quizzes/85001/submissions").session(other).header("X-Survey-Request","1").contentType("application/json").content(answer("forged@example.com"))).andExpect(status().isBadRequest());
    }
    @Test void participationIsPrivateAndDuplicateMemberSubmissionDoesNotCreateAnotherRow()throws Exception{
        var owner=register("participation@example.com");var other=register("participation-other@example.com");
        mvc.perform(get("/api/member/participation").param("ids","85001").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.data",hasSize(0)));
        mvc.perform(post("/api/quizzes/85001/submissions").session(owner).header("X-Survey-Request","1").contentType("application/json").content(answer("participation@example.com"))).andExpect(status().isCreated());
        mvc.perform(get("/api/member/participation").param("ids","85001").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.data[0]").value(85001));
        mvc.perform(get("/api/member/participation").param("ids","85001").session(other)).andExpect(status().isOk()).andExpect(jsonPath("$.data",hasSize(0)));
        mvc.perform(get("/api/member/participation").param("ids","85001")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/member/participation").param("ids","-1").session(owner)).andExpect(status().isBadRequest());
        mvc.perform(post("/api/quizzes/85001/submissions").session(owner).header("X-Survey-Request","1").contentType("application/json").content(answer("participation@example.com"))).andExpect(status().isConflict());
        assertEquals(1,jdbc.queryForObject("select count(*) from quiz_submission where quiz_id=85001",Integer.class));
    }
    @Test void registrationDoesNotClaimPreviousAnonymousAnswersByEmail()throws Exception{
        mvc.perform(post("/api/quizzes/85001/submissions").header("X-Survey-Request","1").contentType("application/json").content(answer("old@example.com"))).andExpect(status().isCreated());
        var member=register("old@example.com");mvc.perform(get("/api/member/submissions").session(member)).andExpect(jsonPath("$.data.totalElements").value(0));
    }
    @Test void profileKeepsEmailAndPasswordChangeExpiresOtherSessions()throws Exception{
        var first=register("profile@example.com");var second=login("profile@example.com",PASSWORD);
        mvc.perform(put("/api/member/profile").session(first).header("X-Survey-Request","1").contentType("application/json").content("{\"name\":\"新姓名\",\"phone\":\"0987654321\",\"email\":\"forged@example.com\",\"version\":0,\"currentPassword\":\"wrong\",\"newPassword\":\"NewPassword123!\"}")).andExpect(status().isBadRequest());
        var result=mvc.perform(put("/api/member/profile").session(first).header("X-Survey-Request","1").contentType("application/json").content("{\"name\":\"新姓名\",\"phone\":\"0987654321\",\"email\":\"forged@example.com\",\"version\":0,\"currentPassword\":\""+PASSWORD+"\",\"newPassword\":\"NewPassword123!\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.email").value("profile@example.com")).andExpect(jsonPath("$.data.name").value("新姓名")).andReturn();
        mvc.perform(get("/api/member/profile").session(second)).andExpect(status().isUnauthorized());
        var updated=(MockHttpSession)result.getRequest().getSession(false);mvc.perform(get("/api/member/profile").session(updated)).andExpect(status().isOk());login("profile@example.com","NewPassword123!");
    }
    @Test void authenticatedAdminCanSetUpPasswordAccountButAnonymousCannot()throws Exception{
        mvc.perform(post("/api/admin/account").header("X-Survey-Request","1").contentType("application/json").content(registration("admin@example.com"))).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/admin/account").sessionAttr("survey.admin",true).header("X-Survey-Request","1").contentType("application/json").content(registration("admin@example.com"))).andExpect(status().isCreated()).andExpect(jsonPath("$.data.role").value("ADMIN"));
        var result=mvc.perform(post("/api/admin/session/password").header("X-Survey-Request","1").contentType("application/json").content("{\"email\":\"admin@example.com\",\"password\":\""+PASSWORD+"\"}")).andExpect(status().isOk()).andReturn();
        mvc.perform(get("/api/admin/quizzes").session((MockHttpSession)result.getRequest().getSession(false))).andExpect(status().isOk());
    }
    @Test void adminSessionStatusAlsoExpiresAfterPasswordChange()throws Exception{
        var created=mvc.perform(post("/api/admin/account").sessionAttr("survey.admin",true).header("X-Survey-Request","1").contentType("application/json").content(registration("expired-admin@example.com"))).andExpect(status().isCreated()).andReturn();
        var first=(MockHttpSession)created.getRequest().getSession(false);
        var second=login("expired-admin@example.com",PASSWORD);
        mvc.perform(put("/api/member/profile").session(first).header("X-Survey-Request","1").contentType("application/json").content("{\"name\":\"管理員\",\"phone\":\"0912345678\",\"version\":0,\"currentPassword\":\""+PASSWORD+"\",\"newPassword\":\"ChangedPassword123!\"}")).andExpect(status().isOk());
        mvc.perform(get("/api/admin/session").session(second)).andExpect(status().isOk()).andExpect(jsonPath("$.data.authenticated").value(false));
    }
    @Test void expiredOrChangedIdentityCannotSilentlySubmitAsGuest()throws Exception{
        var owner=register("expected@example.com");long ownerId=((Number)owner.getAttribute("survey.memberId")).longValue();owner.invalidate();
        String intended=answer("expected@example.com").replace("\"version\":0","\"version\":0,\"memberId\":"+ownerId);
        mvc.perform(post("/api/quizzes/85001/submissions").header("X-Survey-Request","1").contentType("application/json").content(intended)).andExpect(status().isUnauthorized());
        var other=register("changed@example.com");
        mvc.perform(post("/api/quizzes/85001/submissions").session(other).header("X-Survey-Request","1").contentType("application/json").content(answer("changed@example.com").replace("\"version\":0","\"version\":0,\"memberId\":"+ownerId))).andExpect(status().isConflict());
        assertEquals(0,jdbc.queryForObject("select count(*) from quiz_submission where quiz_id=85001",Integer.class));
    }
}
