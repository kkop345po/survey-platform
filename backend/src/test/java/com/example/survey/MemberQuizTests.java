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
class MemberQuizTests {
 @Autowired WebApplicationContext context;@Autowired AdminAccessFilter filter;@Autowired Clock clock;@Autowired JdbcTemplate jdbc;MockMvc mvc;
 @BeforeEach void setup(){mvc=MockMvcBuilders.webAppContextSetup(context).addFilters(filter).build();}
 MockHttpSession member(String email)throws Exception{return (MockHttpSession)mvc.perform(post("/api/member/register").header("X-Survey-Request","1").contentType("application/json").content("{\"name\":\"Owner\",\"phone\":\"0900000000\",\"email\":\""+email+"\",\"password\":\"TemporaryTestPassword123\"}")).andExpect(status().isCreated()).andReturn().getRequest().getSession(false);}
 String input(boolean published,String visibility){var today=LocalDate.now(clock);return """
 {"survey":{"title":"Owned questionnaire","description":"Test only","startDate":"%s","endDate":"%s","published":%s,"version":0,"questions":[{"title":"Comment","type":"TEXT","required":true,"options":[]}]},"visibility":"%s"}
 """.formatted(today,today.plusDays(2),published,visibility);}
 com.jayway.jsonpath.DocumentContext create(MockHttpSession session,boolean published,String visibility)throws Exception{return JsonPath.parse(mvc.perform(post("/api/member/quizzes").session(session).header("X-Survey-Request","1").contentType("application/json").content(input(published,visibility))).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());}
 @Test void draftsAreOwnedAndNeverVisibleByLinkOrPublicId()throws Exception{
  var owner=member("owner@example.com");var other=member("other@example.com");var result=create(owner,false,"UNLISTED");int id=result.read("$.data.survey.id");String token=result.read("$.data.shareToken");
  mvc.perform(get("/api/member/quizzes").session(owner)).andExpect(jsonPath("$.data",hasSize(1)));
  mvc.perform(get("/api/member/quizzes").session(other)).andExpect(jsonPath("$.data",hasSize(0)));
  mvc.perform(get("/api/member/quizzes/"+id).session(other)).andExpect(status().isNotFound());
  mvc.perform(put("/api/member/quizzes/"+id).session(other).header("X-Survey-Request","1").contentType("application/json").content(input(false,"PUBLIC"))).andExpect(status().isNotFound());
  mvc.perform(post("/api/member/quizzes/"+id+"/publish").session(other).header("X-Survey-Request","1").contentType("application/json").content("{\"version\":0}")).andExpect(status().isNotFound());
  mvc.perform(get("/api/quizzes/"+id).param("access",token)).andExpect(status().isNotFound());
  mvc.perform(get("/api/quizzes")).andExpect(jsonPath("$.data.totalElements").value(0));
 }
 @Test void unlistedPublishingNeedsTokenForReadingAndSubmittingAndKeepsCounts()throws Exception{
  var owner=member("owner@example.com");var result=create(owner,false,"UNLISTED");int id=result.read("$.data.survey.id");String token=result.read("$.data.shareToken");
  mvc.perform(post("/api/member/quizzes/"+id+"/publish").session(owner).header("X-Survey-Request","1").contentType("application/json").content("{\"version\":0}")).andExpect(status().isOk());
  mvc.perform(get("/api/quizzes")).andExpect(jsonPath("$.data.totalElements").value(0));
  mvc.perform(get("/api/quizzes/"+id)).andExpect(status().isNotFound());mvc.perform(get("/api/quizzes/"+id).param("access","wrong")).andExpect(status().isNotFound());
  var shared=JsonPath.parse(mvc.perform(get("/api/quizzes/"+id).param("access",token)).andExpect(status().isOk()).andExpect(header().string("Cache-Control","no-store")).andReturn().getResponse().getContentAsString());
  mvc.perform(get("/api/quizzes/"+id+"/statistics")).andExpect(status().isNotFound());
  int version=shared.read("$.data.version"),qid=shared.read("$.data.questions[0].id");
  String answer="{\"version\":"+version+",\"name\":\"Respondent\",\"phone\":\"0900000000\",\"email\":\"answer@example.com\",\"answers\":[{\"questionId\":"+qid+",\"text\":\"Answer\"}]}";
  mvc.perform(post("/api/quizzes/"+id+"/submissions").header("X-Survey-Request","1").contentType("application/json").content(answer)).andExpect(status().isNotFound());
  mvc.perform(post("/api/quizzes/"+id+"/submissions").param("access",token).header("X-Survey-Request","1").contentType("application/json").content(answer)).andExpect(status().isCreated());
  mvc.perform(post("/api/quizzes/"+id+"/submissions").param("access",token).header("X-Survey-Request","1").contentType("application/json").content(answer)).andExpect(status().isConflict());
  assertEquals(1,jdbc.queryForObject("select count(*) from quiz_submission where quiz_id=?",Integer.class,id));
  mvc.perform(get("/api/member/quizzes/"+id+"/statistics").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.data.submissionCount").value(1));
  var other=member("other@example.com");
  mvc.perform(get("/api/member/quizzes/"+id+"/statistics").session(other)).andExpect(status().isNotFound());
  mvc.perform(get("/api/member/quizzes/"+id+"/statistics")).andExpect(status().isUnauthorized());
  mvc.perform(put("/api/member/quizzes/"+id).session(owner).header("X-Survey-Request","1").contentType("application/json").content(input(true,"PUBLIC"))).andExpect(status().isConflict());
 }
 @Test void publicOwnedQuestionnairesAreDiscoverableAndAnonymousCreationIsDenied()throws Exception{
  mvc.perform(get("/api/member/quizzes")).andExpect(status().isUnauthorized());
  mvc.perform(post("/api/member/quizzes").header("X-Survey-Request","1").contentType("application/json").content(input(false,"PUBLIC"))).andExpect(status().isUnauthorized());
  var owner=member("owner@example.com");var result=create(owner,true,"PUBLIC");int id=result.read("$.data.survey.id");
  mvc.perform(get("/api/quizzes")).andExpect(jsonPath("$.data.totalElements").value(1));mvc.perform(get("/api/quizzes/"+id)).andExpect(status().isOk());
  mvc.perform(get("/api/quizzes/"+id+"/statistics")).andExpect(status().isOk());
 }
 @Test void editableDraftsCanChangeVisibilityAndInvalidModesAreRejected()throws Exception{
  var owner=member("owner@example.com");var result=create(owner,false,"UNLISTED");int id=result.read("$.data.survey.id");
  mvc.perform(put("/api/member/quizzes/"+id).session(owner).header("X-Survey-Request","1").contentType("application/json").content(input(false,"PUBLIC"))).andExpect(status().isOk()).andExpect(jsonPath("$.data.visibility").value("PUBLIC"));
  mvc.perform(post("/api/member/quizzes").session(owner).header("X-Survey-Request","1").contentType("application/json").content(input(false,"INVALID"))).andExpect(status().isBadRequest());
 }
}
