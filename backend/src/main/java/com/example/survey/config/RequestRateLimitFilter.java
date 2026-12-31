package com.example.survey.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Clock;
import java.util.HashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Bounded, single-instance limiter. Never trusts a raw client-supplied IP header. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 20)
public class RequestRateLimitFilter extends OncePerRequestFilter {
    private record Window(long expires, int count) {}
    private final Map<String, Window> windows = new HashMap<>();
    private final Clock clock;
    private final boolean enabled;
    public RequestRateLimitFilter(Clock clock, @Value("${survey.rate-limit.enabled:false}") boolean enabled) {
        this.clock=clock; this.enabled=enabled;
    }
    @Override protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws IOException, ServletException {
        String path=req.getRequestURI().substring(req.getContextPath().length());
        boolean login=path.equals("/api/admin/session") || path.equals("/api/admin/session/password") || path.equals("/api/member/session") || path.equals("/api/member/register");
        boolean email=path.matches("/api/member/email/(verification|change)/request")||path.equals("/api/member/password-reset/request");
        boolean reset=path.equals("/api/member/password-reset/confirm");
        boolean submit=path.matches("/api/quizzes/\\d+/submissions");
        if (!enabled || !"POST".equals(req.getMethod()) || (!login && !submit && !email && !reset)) { chain.doFilter(req,res); return; }
        long duration=email?3_600_000:(login||reset)?60_000:600_000;
        int limit=email?10:(login||reset)?10:30;
        String key=(email?"email:":reset?"reset:":login?"login:":"submit:")+req.getRemoteAddr();
        long now=clock.millis();
        long retry=0;
        synchronized(windows) {
            Window previous=windows.get(key);
            if (previous==null || previous.expires<=now) {
                if(windows.size()>=10_000) windows.entrySet().removeIf(e->e.getValue().expires<=now);
                if(windows.size()>=10_000) retry=60;
                else windows.put(key,new Window(now+duration,1));
            } else if(previous.count>=limit) retry=Math.max(1,(previous.expires-now+999)/1000);
            else windows.put(key,new Window(previous.expires,previous.count+1));
        }
        if(retry>0) {
            res.setStatus(429);res.setHeader("Retry-After",Long.toString(retry));res.setHeader("Cache-Control","no-store");
            res.setContentType("application/json;charset=UTF-8");
            res.getWriter().write("{\"success\":false,\"message\":\"操作過於頻繁，請稍後再試。\",\"data\":null}");return;
        }
        chain.doFilter(req,res);
    }
}
