package com.example.survey;
import com.example.survey.config.AdminAccessFilter;
import com.example.survey.service.*;
import com.example.survey.repository.MemberAccountRepository;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Pattern;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.*;
import org.springframework.web.context.WebApplicationContext;
import com.example.survey.dto.AccountViews.Register;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
@SpringBootTest(properties="spring.datasource.url=jdbc:h2:mem:password_reset;DB_CLOSE_DELAY=-1") @ActiveProfiles("test") @Transactional
class PasswordResetTests {
 @Autowired WebApplicationContext context;@Autowired AdminAccessFilter filter;@Autowired JdbcTemplate jdbc;@Autowired EntityManager em;@Autowired AccountService accounts;@Autowired EmailVerificationService verification;@Autowired MemberAccountRepository members;
 @MockitoBean EmailDelivery delivery;@MockitoBean PasswordResetMailDispatcher dispatcher;
 MockMvc mvc;AtomicReference<String> code=new AtomicReference<>();static final String EMAIL="reset@example.invalid",OLD="ResetOldPassword123!",NEW="ResetNewPassword456!";
 @BeforeEach void setup(){mvc=MockMvcBuilders.webAppContextSetup(context).addFilters(filter).build();doAnswer(call->{var matcher=Pattern.compile("[0-9]{6}").matcher((String)call.getArgument(2));assertTrue(matcher.find());code.set(matcher.group());return null;}).when(delivery).send(anyString(),anyString(),anyString());}
 long member(){return accounts.register(new Register("Reset member",EMAIL,"0900000000",OLD),false).getId();}
 ResultActions reset(String email,String value,String password,String confirm)throws Exception{return mvc.perform(post("/api/member/password-reset/confirm").header("X-Survey-Request","1").contentType("application/json").content("{\"email\":\""+email+"\",\"code\":\""+value+"\",\"newPassword\":\""+password+"\",\"confirmPassword\":\""+confirm+"\"}"));}
 MockHttpSession login(String password)throws Exception{return (MockHttpSession)mvc.perform(post("/api/member/session").header("X-Survey-Request","1").contentType("application/json").content("{\"email\":\""+EMAIL+"\",\"password\":\""+password+"\"}")).andExpect(status().isOk()).andReturn().getRequest().getSession(false);}
 String wrong(){return "000000".equals(code.get())?"111111":"000000";}
 @Test void requestIsAnonymousUniformAndDoesNotLeakAccountOrCode()throws Exception{
  member();String first=mvc.perform(post("/api/member/password-reset/request").header("X-Survey-Request","1").contentType("application/json").content("{\"email\":\""+EMAIL+"\"}")).andExpect(status().isOk()).andExpect(header().string("Cache-Control","no-store")).andExpect(jsonPath("$.data.code").doesNotExist()).andExpect(jsonPath("$.data.account").doesNotExist()).andReturn().getResponse().getContentAsString();
  String unknown=mvc.perform(post("/api/member/password-reset/request").header("X-Survey-Request","1").contentType("application/json").content("{\"email\":\"missing@example.invalid\"}")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();assertEquals(first,unknown);verify(dispatcher).request(EMAIL);verify(dispatcher).request("missing@example.invalid");
 }
 @Test void resetRequiresCsrfHeaderAndRejectsMalformedInput()throws Exception{
  mvc.perform(post("/api/member/password-reset/request").contentType("application/json").content("{\"email\":\""+EMAIL+"\"}")).andExpect(status().isForbidden());
  mvc.perform(post("/api/member/password-reset/request").header("X-Survey-Request","1").contentType("application/json").content("{\"email\":\"invalid\"}")).andExpect(status().isBadRequest());
  reset(EMAIL,"123",NEW,NEW).andExpect(status().isBadRequest());verifyNoInteractions(dispatcher);
 }
 @Test void correctCodeChangesPasswordRetainsIdentityAndInvalidatesAllOlderSessions()throws Exception{
  long id=member();var session=login(OLD);var second=login(OLD);verification.requestPasswordReset(EMAIL);String valid=code.get();
  reset(EMAIL,valid,NEW,NEW).andExpect(status().isOk()).andExpect(jsonPath("$.data.account").doesNotExist());
  assertEquals(id,jdbc.queryForObject("select id from member_account where email=?",Long.class,EMAIL));assertEquals("Reset member",jdbc.queryForObject("select name from member_account where id=?",String.class,id));
  mvc.perform(get("/api/member/profile").session(session)).andExpect(status().isUnauthorized());mvc.perform(get("/api/member/profile").session(second)).andExpect(status().isUnauthorized());
  mvc.perform(post("/api/member/session").header("X-Survey-Request","1").contentType("application/json").content("{\"email\":\""+EMAIL+"\",\"password\":\""+OLD+"\"}")).andExpect(status().isUnauthorized());login(NEW);
  reset(EMAIL,valid,NEW,NEW).andExpect(status().isBadRequest());assertNotEquals(NEW,jdbc.queryForObject("select password_hash from member_account where id=?",String.class,id));
 }
 @Test void badCodesExhaustFiveAttemptsAndCannotChangePassword()throws Exception{
  member();verification.requestPasswordReset(EMAIL);String valid=code.get();String wrong=wrong();for(int n=0;n<5;n++)reset(EMAIL,wrong,NEW,NEW).andExpect(status().isBadRequest());reset(EMAIL,valid,NEW,NEW).andExpect(status().isBadRequest());assertEquals(5,jdbc.queryForObject("select attempts from email_challenge where purpose='RESET'",Integer.class));login(OLD);
 }
 @Test void expiredCodeCannotReset()throws Exception{member();verification.requestPasswordReset(EMAIL);String valid=code.get();jdbc.update("update email_challenge set expires_at=dateadd('MINUTE',-1,current_timestamp) where purpose='RESET'");em.clear();reset(EMAIL,valid,NEW,NEW).andExpect(status().isBadRequest());login(OLD);}
 @Test void resendIsThrottledAndReplacesPreviousCode()throws Exception{
  member();verification.requestPasswordReset(EMAIL);String old=code.get();verification.requestPasswordReset(EMAIL);verify(delivery,times(1)).send(anyString(),anyString(),anyString());
  for(int n=0;n<3&&code.get().equals(old);n++){jdbc.update("update email_challenge set sent_at=dateadd('MINUTE',-2,current_timestamp) where purpose='RESET'");em.clear();verification.requestPasswordReset(EMAIL);}assertNotEquals(old,code.get());String latest=code.get();reset(EMAIL,old,NEW,NEW).andExpect(status().isBadRequest());reset(EMAIL,latest,NEW,NEW).andExpect(status().isOk());
 }
 @Test void chineseOrMismatchedPasswordsDoNotConsumeValidCode()throws Exception{
  member();verification.requestPasswordReset(EMAIL);String valid=code.get();reset(EMAIL,valid,"中文測試密碼不得使用","中文測試密碼不得使用").andExpect(status().isBadRequest());reset(EMAIL,valid,NEW,OLD).andExpect(status().isBadRequest());assertEquals(0,jdbc.queryForObject("select attempts from email_challenge where purpose='RESET'",Integer.class));reset(EMAIL,valid,NEW,NEW).andExpect(status().isOk());
 }
 @Test void unknownEmailAndWrongCodeHaveTheSameError()throws Exception{member();verification.requestPasswordReset(EMAIL);String known=reset(EMAIL,wrong(),NEW,NEW).andExpect(status().isBadRequest()).andReturn().getResponse().getContentAsString();String unknown=reset("missing@example.invalid","123456",NEW,NEW).andExpect(status().isBadRequest()).andReturn().getResponse().getContentAsString();assertEquals(known,unknown);}
 @Test void passwordChangeInvalidatesAnEarlierResetCode()throws Exception{long id=member();verification.requestPasswordReset(EMAIL);String valid=code.get();accounts.update(id,new com.example.survey.dto.AccountViews.Update("Reset member","0900000000",0L,OLD,"OtherPassword123!"));reset(EMAIL,valid,NEW,NEW).andExpect(status().isBadRequest());}
 @Test void changeEmailCodeCannotBeUsedToResetPassword()throws Exception{long id=member();verification.requestChange(id,"new-reset@example.invalid",OLD,0L);reset(EMAIL,code.get(),NEW,NEW).andExpect(status().isBadRequest());login(OLD);}
 @Test @Transactional(propagation=Propagation.NOT_SUPPORTED) void failedAttemptsAreCommittedBetweenIndependentRequests()throws Exception{long id=member();try{verification.requestPasswordReset(EMAIL);String valid=code.get();String wrong=wrong();for(int n=0;n<3;n++)reset(EMAIL,wrong,NEW,NEW).andExpect(status().isBadRequest());assertEquals(3,jdbc.queryForObject("select attempts from email_challenge where member_id=? and purpose='RESET'",Integer.class,id));reset(EMAIL,valid,NEW,NEW).andExpect(status().isOk());}finally{jdbc.update("delete from email_challenge where member_id=?",id);members.deleteById(id);}}
 @Test @Transactional(propagation=Propagation.NOT_SUPPORTED) void smtpFailureRollsBackChallengeWithoutChangingAccount(){long id=member();try{doThrow(new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,"SMTP unavailable")).when(delivery).send(anyString(),anyString(),anyString());assertThrows(org.springframework.web.server.ResponseStatusException.class,()->verification.requestPasswordReset(EMAIL));assertEquals(0,jdbc.queryForObject("select count(*) from email_challenge where member_id=?",Integer.class,id));assertEquals(0,jdbc.queryForObject("select auth_version from member_account where id=?",Integer.class,id));}finally{jdbc.update("delete from email_challenge where member_id=?",id);members.deleteById(id);}}
 @Test void unknownAddressDoesNotCreateChallengeOrSendMail(){verification.requestPasswordReset("missing@example.invalid");verifyNoInteractions(delivery);assertEquals(0,jdbc.queryForObject("select count(*) from email_challenge",Integer.class));}
 @Test void fullBackgroundQueueStillReturnsTheSameGenericRequestResponse()throws Exception{doThrow(new org.springframework.core.task.TaskRejectedException("Queue busy")).when(dispatcher).request(anyString());mvc.perform(post("/api/member/password-reset/request").header("X-Survey-Request","1").contentType("application/json").content("{\"email\":\"missing@example.invalid\"}")).andExpect(status().isOk()).andExpect(jsonPath("$.data.resendAfterSeconds").value(60));}
}
