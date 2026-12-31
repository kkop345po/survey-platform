package com.example.survey;

import com.example.survey.config.RequestRateLimitFilter;
import java.time.*;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.*;
import static org.junit.jupiter.api.Assertions.*;

class RequestRateLimitTests {
    static class MutableClock extends Clock {
        long now=0;
        public ZoneId getZone(){return ZoneOffset.UTC;}
        public Clock withZone(ZoneId zone){return this;}
        public Instant instant(){return Instant.ofEpochMilli(now);}
    }
    private int request(RequestRateLimitFilter filter,String path,String ip,String forwarded) throws Exception {
        var req=new MockHttpServletRequest("POST",path);req.setRemoteAddr(ip);
        if(forwarded!=null)req.addHeader("X-Forwarded-For",forwarded);
        var res=new MockHttpServletResponse();
        filter.doFilter(req,res,(a,b)->((jakarta.servlet.http.HttpServletResponse)b).setStatus(204));
        if(res.getStatus()==429)assertTrue(Integer.parseInt(res.getHeader("Retry-After"))>0);
        return res.getStatus();
    }
    @Test void loginLimitsShareAddressAndCannotBeBypassedWithRawForwardedHeader() throws Exception {
        var filter=new RequestRateLimitFilter(Clock.systemUTC(),true);
        for(int i=0;i<10;i++)assertEquals(204,request(filter,"/api/member/session","10.0.0.1","192.0.2."+i));
        assertEquals(429,request(filter,"/api/admin/session/password","10.0.0.1","192.0.2.99"));
        assertEquals(204,request(filter,"/api/member/register","10.0.0.2",null));
    }
    @Test void submissionHasSeparateQuotaAndWindowResets() throws Exception {
        var clock=new MutableClock();var filter=new RequestRateLimitFilter(clock,true);
        for(int i=0;i<30;i++)assertEquals(204,request(filter,"/api/quizzes/42/submissions","10.0.0.1",null));
        assertEquals(429,request(filter,"/api/quizzes/43/submissions","10.0.0.1",null));
        assertEquals(204,request(filter,"/api/member/session","10.0.0.1",null));
        clock.now=600001;
        assertEquals(204,request(filter,"/api/quizzes/42/submissions","10.0.0.1",null));
    }
    @Test void unrelatedEndpointsAndDisabledDevelopmentLimiterAreUnaffected() throws Exception {
        var filter=new RequestRateLimitFilter(Clock.systemUTC(),true);
        for(int i=0;i<40;i++)assertEquals(204,request(filter,"/api/member/profile","10.0.0.1",null));
        var disabled=new RequestRateLimitFilter(Clock.systemUTC(),false);
        for(int i=0;i<12;i++)assertEquals(204,request(disabled,"/api/admin/session","10.0.0.1",null));
    }
    @Test void emailRequestsShareHourlyQuotaAndResetIndependently() throws Exception {
        var clock=new MutableClock();var filter=new RequestRateLimitFilter(clock,true);
        for(int i=0;i<10;i++)assertEquals(204,request(filter,"/api/member/email/verification/request","10.0.0.3",null));
        assertEquals(429,request(filter,"/api/member/email/change/request","10.0.0.3",null));
        assertEquals(204,request(filter,"/api/member/session","10.0.0.3",null));
        clock.now=3600001;assertEquals(204,request(filter,"/api/member/email/change/request","10.0.0.3",null));
    }
    @Test void passwordResetMailSharesEmailQuotaAndConfirmHasItsOwnLimit() throws Exception {
        var clock=new MutableClock();var filter=new RequestRateLimitFilter(clock,true);
        for(int i=0;i<10;i++)assertEquals(204,request(filter,"/api/member/password-reset/request","10.0.0.4",null));
        assertEquals(429,request(filter,"/api/member/email/verification/request","10.0.0.4",null));
        for(int i=0;i<10;i++)assertEquals(204,request(filter,"/api/member/password-reset/confirm","10.0.0.4",null));
        assertEquals(429,request(filter,"/api/member/password-reset/confirm","10.0.0.4",null));
        assertEquals(204,request(filter,"/api/member/session","10.0.0.4",null));
        clock.now=60001;assertEquals(204,request(filter,"/api/member/password-reset/confirm","10.0.0.4",null));
    }
}
