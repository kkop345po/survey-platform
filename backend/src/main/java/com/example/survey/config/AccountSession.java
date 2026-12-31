package com.example.survey.config;
import com.example.survey.entity.MemberAccount;
import com.example.survey.repository.MemberAccountRepository;
import jakarta.servlet.http.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
@Component
public class AccountSession {
    private final MemberAccountRepository accounts;
    public AccountSession(MemberAccountRepository accounts){this.accounts=accounts;}
    public MemberAccount current(HttpServletRequest request){
        var session=request.getSession(false);if(session==null || !(session.getAttribute("survey.memberId") instanceof Number id))return null;
        var account=accounts.findById(id.longValue()).orElse(null);Object revision=session.getAttribute("survey.authVersion");
        if(account==null || !(revision instanceof Number version) || account.getAuthVersion()!=version.longValue()){
            session.invalidate();throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"登入已失效，請重新登入。");
        }
        return account;
    }
    public MemberAccount require(HttpServletRequest request){var account=current(request);if(account==null)throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"請先登入會員。");return account;}
    public MemberAccount requireVerified(HttpServletRequest request){var account=require(request);if(!account.isEmailVerified())throw new ResponseStatusException(HttpStatus.FORBIDDEN,"請先驗證 Email 後再使用這項功能。");return account;}
    public void establish(HttpServletRequest request,MemberAccount account){
        var old=request.getSession(false);if(old!=null)old.invalidate();var session=request.getSession(true);session.setMaxInactiveInterval(1800);
        session.setAttribute("survey.memberId",account.getId());session.setAttribute("survey.authVersion",account.getAuthVersion());
        if("ADMIN".equals(account.getRole()))session.setAttribute("survey.admin",true);
    }
}
