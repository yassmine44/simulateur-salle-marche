package tn.esprit.simulateurbackend.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.simulateurbackend.entity.CourseExamVersion;
import java.util.Optional;
public interface CourseExamVersionRepository extends JpaRepository<CourseExamVersion, Long> {
    Optional<CourseExamVersion> findFirstByCourseIdOrderByVersionDesc(Long courseId);
    Optional<CourseExamVersion> findFirstByCourseIdOrderByVersionAsc(Long courseId);
}
