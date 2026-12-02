package tn.esprit.simulateurbackend.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.simulateurbackend.entity.LessonLearningContent;
import java.util.Optional;
import java.util.Collection;
public interface LessonLearningContentRepository extends JpaRepository<LessonLearningContent, Long> {
    Optional<LessonLearningContent> findByLessonId(Long lessonId);
    void deleteByLessonIdIn(Collection<Long> lessonIds);
}
