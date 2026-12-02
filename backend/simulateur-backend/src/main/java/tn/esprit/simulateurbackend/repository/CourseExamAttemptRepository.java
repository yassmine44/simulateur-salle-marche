package tn.esprit.simulateurbackend.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.simulateurbackend.entity.CourseExamAttempt;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
public interface CourseExamAttemptRepository extends JpaRepository<CourseExamAttempt, Long> {
    Optional<CourseExamAttempt> findByUserIdAndRequestId(Long userId, UUID requestId);
    List<CourseExamAttempt> findByUserIdAndCourseIdOrderByEvaluatedAtDescIdDesc(Long userId, Long courseId);
}
