package com.example.survey.config;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.Set;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** 本機開發管理工作階段。未登入者不能讀取草稿或呼叫管理 API。 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE+10)
public class AdminAccessFilter extends OncePerRequestFilter {
    private final AccountSession accounts;
    public AdminAccessFilter(AccountSession accounts){this.accounts=accounts;}
    private static final Set<String> ORIGINS=Set.of("http://localhost:4200","http://127.0.0.1:4200","http://localhost:8080","http://127.0.0.1:8080","http://127.0.0.1:4201");
    @Override protected void doFilterInternal(HttpServletRequest request,HttpServletResponse response,FilterChain chain) throws ServletException,IOException {
        String path=request.getServletPath();
        if (path.isEmpty()) path=request.getRequestURI().substring(request.getContextPath().length());
        if (!path.startsWith("/api/")) { chain.doFilter(request,response);return; }
        if (path.startsWith("/api/admin/") || path.startsWith("/api/member/")) response.setHeader("Cache-Control","no-store");
        boolean mutation=!Set.of("GET","HEAD","OPTIONS").contains(request.getMethod());
        String origin=request.getHeader("Origin");
        if (mutation && (!"1".equals(request.getHeader("X-Survey-Request")) || (origin!=null && !ORIGINS.contains(origin)))) {
            reject(response,403,"請從問卷網站送出操作。");return;
        }
        boolean sessionEndpoint=(path.equals("/api/admin/session") && Set.of("GET","POST").contains(request.getMethod())) || (path.equals("/api/admin/session/password") && request.getMethod().equals("POST"));
        HttpSession session=request.getSession(false);
        if(path.startsWith("/api/admin/") && !sessionEndpoint && session!=null && session.getAttribute("survey.memberId")!=null){
            try{var account=accounts.require(request);if(!"ADMIN".equals(account.getRole())){reject(response,401,"請先登入管理工作台。");return;}}
            catch(org.springframework.web.server.ResponseStatusException error){reject(response,401,"登入已失效，請重新登入。");return;}
        }
        if (path.startsWith("/api/admin/") && !sessionEndpoint && (session==null || !Boolean.TRUE.equals(session.getAttribute("survey.admin")))) {
            reject(response,401,"請先登入管理工作台。");return;
        }
        chain.doFilter(request,response);
    }
    private void reject(HttpServletResponse response,int status,String message) throws IOException {
        response.setStatus(status);response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"success\":false,\"message\":\""+message+"\",\"data\":null}");
    }
}
