package com.example.survey.controller;

import com.example.survey.dto.ApiResponse;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/admin/session")
public class AdminSessionController {
    private final String key;
    private final com.example.survey.config.AccountSession accounts;
    public AdminSessionController(@Value("${survey.admin.key:}") String key,com.example.survey.config.AccountSession accounts) { this.key=key;this.accounts=accounts; }
    public record Login(@NotBlank @Size(max=256) String key) {}
    @GetMapping public ApiResponse<Map<String,Boolean>> status(HttpServletRequest request) {
        var session=request.getSession(false);
        if(session!=null && session.getAttribute("survey.memberId")!=null){
            try{var account=accounts.require(request);if(!"ADMIN".equals(account.getRole()))return ApiResponse.ok(Map.of("authenticated",false));}
            catch(ResponseStatusException error){if(error.getStatusCode().value()!=401)throw error;return ApiResponse.ok(Map.of("authenticated",false));}
        }
        return ApiResponse.ok(Map.of("authenticated",session!=null && Boolean.TRUE.equals(session.getAttribute("survey.admin"))));
    }
    @PostMapping public ApiResponse<Map<String,Boolean>> login(@Valid @RequestBody Login login,HttpServletRequest request) {
        if (key.length()<32) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"尚未設定管理金鑰，請執行管理金鑰設定工具。");
        if (!MessageDigest.isEqual(key.getBytes(StandardCharsets.UTF_8),login.key().getBytes(StandardCharsets.UTF_8))) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"管理金鑰不正確。");
        var old=request.getSession(false);if(old!=null)old.invalidate();
        var session=request.getSession(true);session.setAttribute("survey.admin",true);session.setMaxInactiveInterval(1800);
        return ApiResponse.ok(Map.of("authenticated",true));
    }
    @DeleteMapping public ApiResponse<Map<String,Boolean>> logout(HttpServletRequest request) {
        var session=request.getSession(false);if(session!=null)session.invalidate();return ApiResponse.ok(Map.of("authenticated",false));
    }
}
