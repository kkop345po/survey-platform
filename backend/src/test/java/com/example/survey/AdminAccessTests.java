package com.example.survey;
import com.example.survey.config.AdminAccessFilter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties="survey.admin.key=test-only-random-management-key-at-least-32-chars")
@ActiveProfiles("test")
class AdminAccessTests {
    @Autowired WebApplicationContext context;
    @Autowired AdminAccessFilter filter;
    MockMvc mvc;
    @BeforeEach void setup(){mvc=MockMvcBuilders.webAppContextSetup(context).addFilters(filter).build();}
    @Test void adminReadsAndWritesNeedSession() throws Exception {
        mvc.perform(get("/api/admin/quizzes")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/admin/quizzes").header("X-Survey-Request","1")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/session")).andExpect(status().isOk()).andExpect(jsonPath("$.data.authenticated").value(false));
    }
    @Test void crossSiteAndMissingRequestHeaderAreRejected() throws Exception {
        mvc.perform(post("/api/quizzes/1/submissions")).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/session").header("X-Survey-Request","1").header("Origin","https://example.org")).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/session").header("X-Survey-Request","1").header("Sec-Fetch-Site","cross-site")).andExpect(status().isForbidden());
    }
    @Test void loginCreatesSessionAndLogoutInvalidatesIt() throws Exception {
        mvc.perform(post("/api/admin/session").header("X-Survey-Request","1").contentType("application/json").content("{\"key\":\"wrong\"}")).andExpect(status().isUnauthorized());
        var result=mvc.perform(post("/api/admin/session").header("X-Survey-Request","1").contentType("application/json").content("{\"key\":\"test-only-random-management-key-at-least-32-chars\"}"))
            .andExpect(status().isOk()).andReturn();
        var session=(org.springframework.mock.web.MockHttpSession)result.getRequest().getSession(false);
        mvc.perform(get("/api/admin/quizzes").session(session)).andExpect(status().isOk());
        mvc.perform(delete("/api/admin/session").session(session).header("X-Survey-Request","1")).andExpect(status().isOk());
        org.junit.jupiter.api.Assertions.assertTrue(session.isInvalid());
    }
}
