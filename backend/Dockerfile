FROM eclipse-temurin:21-jdk AS build
WORKDIR /build
COPY gradlew settings.gradle build.gradle ./
COPY gradle ./gradle
RUN chmod +x gradlew
COPY src ./src
RUN ./gradlew bootJar --no-daemon
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN groupadd --system survey && useradd --system --gid survey survey
COPY --from=build /build/build/libs/*SNAPSHOT.jar /app/app.jar
USER survey
EXPOSE 8080
ENTRYPOINT ["java","-jar","/app/app.jar"]
