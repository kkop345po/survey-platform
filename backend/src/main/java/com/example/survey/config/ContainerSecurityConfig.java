package com.example.survey.config;

import java.net.URI;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/** Refuse accidental public HTTP deployment. Loopback HTTP is for local Compose only. */
@Configuration
@Profile("container")
public class ContainerSecurityConfig {
    public ContainerSecurityConfig(@Value("${survey.security.allowed-origins}") String origins,
            @Value("${server.servlet.session.cookie.secure:true}") boolean secure) {
        validate(origins,secure);
    }
    public static void validate(String origins, boolean secure) {
        if(origins.isBlank())throw new IllegalArgumentException("An explicit deployment origin is required");
        for(String value:origins.split(",")) {
            URI uri=URI.create(value.trim());
            if(uri.getHost()==null || uri.getUserInfo()!=null || uri.getQuery()!=null || uri.getFragment()!=null || (uri.getPath()!=null&&!uri.getPath().isEmpty()))
                throw new IllegalArgumentException("Allowed origin must contain only scheme, host and optional port");
            boolean local=Set.of("localhost","127.0.0.1","::1","[::1]").contains(uri.getHost());
            if(!"https".equals(uri.getScheme()) && !(local&&"http".equals(uri.getScheme())))
                throw new IllegalArgumentException("Public deployment requires HTTPS");
            if(!local&&!secure)throw new IllegalArgumentException("Public deployment requires Secure cookies");
        }
    }
}
