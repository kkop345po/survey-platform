package com.example.survey.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.LocalDate;
import java.time.LocalDateTime;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "quiz")
public class Quiz extends IdentifiedEntity {
    @Column(name = "title", nullable = false, length = 120)
    private String title;

    @Column(name = "description", nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @JdbcTypeCode(SqlTypes.TINYINT)
    @Column(name = "is_published", nullable = false)
    private boolean published;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    protected Quiz() {}

    public Quiz(String title, String description, LocalDate startDate, LocalDate endDate, boolean published, LocalDateTime now) {
        this.createdAt = now; revise(title, description, startDate, endDate, published, now);
    }
    public void revise(String title, String description, LocalDate startDate, LocalDate endDate, boolean published, LocalDateTime now) {
        this.title=title; this.description=description; this.startDate=startDate; this.endDate=endDate;
        this.published=published; this.updatedAt=now;
    }
    public void publish(LocalDateTime now) { this.published=true; this.updatedAt=now; }
    public void touch(LocalDateTime now) { this.updatedAt=now; }

    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public LocalDate getStartDate() { return startDate; }
    public LocalDate getEndDate() { return endDate; }
    public boolean isPublished() { return published; }
    public long getVersion() { return version; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
