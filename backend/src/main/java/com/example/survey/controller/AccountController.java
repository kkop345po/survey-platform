package com.example.survey.controller;
import com.example.survey.config.AccountSession;
import com.example.survey.dto.ApiResponse;
import com.example.survey.dto.AccountViews.*;
import com.example.survey.dto.QuizViews.PageResult;
import com.example.survey.service.AccountService;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
@RestController
public class AccountController {
    private final AccountService accounts;private final AccountSession sessions;
    public AccountController(AccountService accounts,AccountSession sessions){this.accounts=accounts;this.sessions=sessions;}
    @PostMapping("/api/member/register") @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<Profile> register(@Valid @RequestBody Register input,HttpServletRequest request){var a=accounts.register(input,false);sessions.establish(request,a);return ApiResponse.ok(AccountService.view(a));}
    @PostMapping("/api/admin/account") @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<Profile> admin(@Valid @RequestBody Register input,HttpServletRequest request){var a=accounts.register(input,true);sessions.establish(request,a);return ApiResponse.ok(AccountService.view(a));}
    @PostMapping("/api/member/session")
    public ApiResponse<Profile> login(@Valid @RequestBody Login input,HttpServletRequest request){return login(input,request,false);}
    @PostMapping("/api/admin/session/password")
    public ApiResponse<Profile> adminLogin(@Valid @RequestBody Login input,HttpServletRequest request){return login(input,request,true);}
    private ApiResponse<Profile> login(Login input,HttpServletRequest request,boolean admin){var a=accounts.login(input,admin);sessions.establish(request,a);return ApiResponse.ok(AccountService.view(a));}
    @GetMapping("/api/member/session")
    public ApiResponse<Status> status(HttpServletRequest request){try{var a=sessions.current(request);return ApiResponse.ok(new Status(a!=null,a==null?null:AccountService.view(a)));}catch(ResponseStatusException error){if(error.getStatusCode().value()!=401)throw error;return ApiResponse.ok(new Status(false,null));}}
    @DeleteMapping("/api/member/session")
    public ApiResponse<Status> logout(HttpServletRequest request){var session=request.getSession(false);if(session!=null)session.invalidate();return ApiResponse.ok(new Status(false,null));}
    @GetMapping("/api/member/profile")
    public ApiResponse<Profile> profile(HttpServletRequest request){return ApiResponse.ok(AccountService.view(sessions.require(request)));}
    @PutMapping("/api/member/profile")
    public ApiResponse<Profile> update(@Valid @RequestBody Update input,HttpServletRequest request){var a=accounts.update(sessions.require(request).getId(),input);sessions.establish(request,a);return ApiResponse.ok(AccountService.view(a));}
    @GetMapping("/api/member/submissions")
    public ApiResponse<PageResult<History>> history(HttpServletRequest request,@RequestParam(defaultValue="") String keyword,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="10") int size){return ApiResponse.ok(accounts.history(sessions.require(request).getId(),keyword,page,size));}
    @GetMapping("/api/member/participation")
    public ApiResponse<java.util.List<Long>> participation(HttpServletRequest request,@RequestParam java.util.List<Long> ids){return ApiResponse.ok(accounts.participation(sessions.require(request),ids));}
    @GetMapping("/api/member/submissions/{id}")
    public ApiResponse<OwnDetail> ownDetail(@PathVariable Long id,HttpServletRequest request){return ApiResponse.ok(accounts.ownDetail(sessions.require(request).getId(),id));}
}
