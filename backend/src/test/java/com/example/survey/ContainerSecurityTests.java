package com.example.survey;
import com.example.survey.config.ContainerSecurityConfig;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class ContainerSecurityTests {
    @Test void loopbackHttpIsExplicitlyAllowedForLocalCompose(){assertDoesNotThrow(()->ContainerSecurityConfig.validate("http://localhost:8088",false));}
    @Test void publicHttpsRequiresSecureCookie(){assertThrows(IllegalArgumentException.class,()->ContainerSecurityConfig.validate("https://survey.example.com",false));assertDoesNotThrow(()->ContainerSecurityConfig.validate("https://survey.example.com",true));}
    @Test void publicHttpAndMalformedOriginsAreRejected(){for(String origin:new String[]{"http://survey.example.com","*","https://survey.example.com/path","https://user@survey.example.com",""})assertThrows(IllegalArgumentException.class,()->ContainerSecurityConfig.validate(origin,true));}
    @Test void publicDeploymentRejectsLocalMailOrDisabledVerification(){
        assertThrows(IllegalArgumentException.class,()->new ContainerSecurityConfig("https://survey.example.com",true,"local",true,true));
        assertThrows(IllegalArgumentException.class,()->new ContainerSecurityConfig("https://survey.example.com",true,"smtp",false,true));
        assertThrows(IllegalArgumentException.class,()->new ContainerSecurityConfig("https://survey.example.com",true,"smtp",true,false));
        assertDoesNotThrow(()->new ContainerSecurityConfig("https://survey.example.com",true,"smtp",true,true));
        assertDoesNotThrow(()->new ContainerSecurityConfig("http://localhost:8088",false,"local",true,false));
    }
}
