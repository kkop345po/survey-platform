package com.example.survey.service;
import com.example.survey.dto.QuizViews.Detail;
import com.example.survey.dto.QuizWrites.*;
import com.example.survey.entity.MemberQuiz;
import com.example.survey.repository.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
@Service @Transactional
public class MemberQuizService {
 public record Input(@NotNull @Valid Save survey,@NotNull @Pattern(regexp="PUBLIC|UNLISTED") String visibility){}
 public record OwnQuiz(Detail survey,String visibility,String shareToken,java.time.LocalDateTime closedAt){}
 private final java.time.Clock clock;
 private final MemberQuizRepository owners;private final QuizRepository quizzes;private final QuizWriteService write;private final QuizQueryService query;
 public MemberQuizService(MemberQuizRepository owners,QuizRepository quizzes,QuizWriteService write,QuizQueryService query,java.time.Clock clock){this.owners=owners;this.quizzes=quizzes;this.write=write;this.query=query;this.clock=clock;}
 @Transactional(readOnly=true) public List<OwnQuiz> list(Long member){return owners.findByMemberIdOrderByQuizIdDesc(member).stream().map(this::view).toList();}
 @Transactional(readOnly=true) public OwnQuiz detail(Long member,Long id){return view(own(member,id));}
 @Transactional(readOnly=true) public com.example.survey.dto.QuizViews.Statistics statistics(Long member,Long id){own(member,id);return query.statistics(id,true);}
 public OwnQuiz create(Long member,Input input){var saved=write.create(input.survey());return view(owners.saveAndFlush(new MemberQuiz(saved.id(),member,input.visibility())));}
 public OwnQuiz update(Long member,Long id,Input input){var owned=own(member,id);quizzes.lockById(id).orElseThrow(this::missing);write.update(id,input.survey());owned.visibility(input.visibility());owners.flush();return view(owned);}
 public OwnQuiz publish(Long member,Long id,Publish input){var owned=own(member,id);write.publish(id,input);return view(owned);}
 public OwnQuiz close(Long member,Long id,Publish input){
  var owned=own(member,id);var quiz=quizzes.lockById(id).orElseThrow(this::missing);
  if(owned.getClosedAt()!=null)return view(owned);
  if(!quiz.isPublished())throw new ResponseStatusException(HttpStatus.CONFLICT,"草稿尚未發布，不需要提前關閉。");
  if(input.version()==null||input.version()!=quiz.getVersion())throw new ResponseStatusException(HttpStatus.CONFLICT,"問卷內容已更新，請重新載入後再關閉。");
  if(quiz.getEndDate().isBefore(java.time.LocalDate.now(clock)))throw new ResponseStatusException(HttpStatus.CONFLICT,"這份問卷已經結束。");
  var now=java.time.LocalDateTime.now(clock);owned.close(now);quiz.touch(now);quizzes.flush();owners.flush();return view(owned);
 }
 private MemberQuiz own(Long member,Long id){return owners.findById(id).filter(q->q.getMemberId().equals(member)).orElseThrow(this::missing);}
 private OwnQuiz view(MemberQuiz row){return new OwnQuiz(query.detail(row.getQuizId(),true),row.getVisibility(),row.getShareToken(),row.getClosedAt());}
 private ResponseStatusException missing(){return new ResponseStatusException(HttpStatus.NOT_FOUND,"找不到你的問卷。");}
}
