package com.example.survey.service;
import com.example.survey.dto.AccountViews.*;
import com.example.survey.dto.QuizViews.PageResult;
import com.example.survey.entity.MemberAccount;
import com.example.survey.repository.*;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.Locale;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
@Service @Transactional
public class AccountService {
    private final MemberAccountRepository accounts;private final PasswordEncoder encoder;private final Clock clock;
    private final QuizSubmissionRepository submissions;private final QuizQueryService query;private final QuizResponseService responses;
    private final String dummyHash;private final EmailVerificationService verification;
    public AccountService(MemberAccountRepository accounts,PasswordEncoder encoder,Clock clock,QuizSubmissionRepository submissions,QuizQueryService query,QuizResponseService responses,EmailVerificationService verification){this.accounts=accounts;this.encoder=encoder;this.clock=clock;this.submissions=submissions;this.query=query;this.responses=responses;this.verification=verification;this.dummyHash=encoder.encode(java.util.UUID.randomUUID().toString());}
    public MemberAccount register(Register input,boolean admin){
        String email=email(input.email());password(input.password());
        if(accounts.existsByEmail(email))throw new ResponseStatusException(HttpStatus.CONFLICT,"這個 Email 已經註冊，請使用登入。");
        var account=accounts.saveAndFlush(new MemberAccount(input.name().trim(),email,input.phone(),encoder.encode(input.password()),admin?"ADMIN":"MEMBER",LocalDateTime.now(clock)));verification.registration(account);accounts.flush();return account;
    }
    @Transactional(readOnly=true) public MemberAccount login(Login input,boolean admin){
        String email=email(input.email());var account=accounts.findByEmail(email).orElse(null);
        boolean valid=input.password().getBytes(StandardCharsets.UTF_8).length<=72 && encoder.matches(input.password(),account==null?dummyHash:account.getPasswordHash());
        if(!valid || account==null || (admin && !"ADMIN".equals(account.getRole())))throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"信箱或密碼不正確，或帳號沒有管理權限。");
        return account;
    }
    public MemberAccount update(Long id,Update input){
        var account=accounts.lockById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.UNAUTHORIZED,"請重新登入。"));
        if(account.getVersion()!=input.version())throw new ResponseStatusException(HttpStatus.CONFLICT,"會員資料已更新，請重新載入後修改。");
        String hash=null;
        if(input.newPassword()!=null && !input.newPassword().isEmpty()){
            password(input.newPassword());
            if(input.currentPassword()==null || input.currentPassword().getBytes(StandardCharsets.UTF_8).length>72 || !encoder.matches(input.currentPassword(),account.getPasswordHash()))bad("目前密碼不正確，無法變更密碼。");
            hash=encoder.encode(input.newPassword());
        }
        account.update(input.name().trim(),input.phone(),hash,LocalDateTime.now(clock));accounts.flush();return account;
    }
    @Transactional(readOnly=true) public PageResult<History> history(Long id,String keyword,int page,int size){
        if(page<0 || size<1 || size>100 || keyword.length()>120)bad("頁碼從 0 開始，每頁 1 至 100 筆，搜尋最多 120 字。");
        String pattern="%"+keyword.trim().toLowerCase(Locale.ROOT).replace("\\","\\\\").replace("%","\\%").replace("_","\\_")+"%";
        var result=submissions.memberHistory(id,pattern,PageRequest.of(page,size));
        return new PageResult<>(result.getContent().stream().map(r->new History(r.getId(),r.getQuizId(),r.getTitle(),r.getSubmittedAt())).toList(),page,size,result.getTotalElements(),result.getTotalPages());
    }
    @Transactional(readOnly=true) public OwnDetail ownDetail(Long memberId,Long submissionId){
        if(submissionId<=0)bad("作答編號必須是正整數。");
        var row=submissions.findByIdAndMemberId(submissionId,memberId).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"找不到你的這筆作答。"));
        return new OwnDetail(query.detail(row.getQuizId(),true),responses.detail(row.getQuizId(),row.getId()));
    }
    public static Profile view(MemberAccount a){return new Profile(a.getId(),a.getName(),a.getEmail(),a.getPhone(),a.getRole(),a.getVersion(),a.isEmailVerified());}
    @Transactional(readOnly=true) public java.util.List<Long> participation(MemberAccount account,java.util.List<Long> ids){
        if(ids==null||ids.isEmpty()||ids.size()>100||ids.stream().anyMatch(id->id==null||id<=0))bad("一次可查詢 1 至 100 個有效問卷編號。");
        return submissions.participated(ids,account.getId(),account.getEmail().trim().toLowerCase(Locale.ROOT));
    }
    private static String email(String value){String email=value.trim().toLowerCase(Locale.ROOT);if(!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+"))bad("請輸入有效的電子郵件地址。");return email;}
    private static void password(String value){if(value==null || value.length()<8 || value.length()>64 || !value.chars().allMatch(c->c>=32&&c<=126))bad("新密碼須為 8 至 64 個半形英文字母、數字或符號，不能包含中文或全形字元。");}
    private static void bad(String message){throw new ResponseStatusException(HttpStatus.BAD_REQUEST,message);}
}
