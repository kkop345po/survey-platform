package com.example.survey.entity;
import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity @Table(name="member_account")
public class MemberAccount extends IdentifiedEntity {
    @Column(nullable=false,length=100) private String name;
    @Column(nullable=false,unique=true,length=254) private String email;
    @Column(nullable=false,length=10) private String phone;
    @Column(name="password_hash",nullable=false,length=255) private String passwordHash;
    @Column(nullable=false,length=10) private String role;
    @Column(name="auth_version",nullable=false) private long authVersion;
    @Version @Column(nullable=false) private long version;
    @Column(name="created_at",nullable=false,updatable=false) private LocalDateTime createdAt;
    @Column(name="updated_at",nullable=false) private LocalDateTime updatedAt;
    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.TINYINT)
    @org.hibernate.annotations.ColumnDefault("1")
    @Column(name="email_verified",nullable=false) private boolean emailVerified=true;
    protected MemberAccount(){}
    public MemberAccount(String name,String email,String phone,String hash,String role,LocalDateTime now){this.name=name;this.email=email;this.phone=phone;this.passwordHash=hash;this.role=role;this.createdAt=now;this.updatedAt=now;}
    public void update(String name,String phone,String hash,LocalDateTime now){this.name=name;this.phone=phone;this.updatedAt=now;if(hash!=null){this.passwordHash=hash;this.authVersion++;}}
    public String getName(){return name;} public String getEmail(){return email;}public String getPhone(){return phone;}
    public String getPasswordHash(){return passwordHash;}public String getRole(){return role;}public long getAuthVersion(){return authVersion;}public long getVersion(){return version;}
    public boolean isEmailVerified(){return emailVerified;}
    public void requireEmailVerification(){emailVerified=false;}
    public void verifyEmail(LocalDateTime now){emailVerified=true;authVersion++;updatedAt=now;}
    public void resetPassword(String hash,LocalDateTime now){passwordHash=hash;emailVerified=true;authVersion++;updatedAt=now;}
    public void changeEmail(String email,LocalDateTime now){this.email=email;emailVerified=true;authVersion++;updatedAt=now;}
}
