package tn.esprit.simulateurbackend.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.simulateurbackend.entity.CourseBadgeAward;
import java.util.List;
import java.util.Optional;
public interface CourseBadgeAwardRepository extends JpaRepository<CourseBadgeAward, Long> {
    Optional<CourseBadgeAward> findByUserIdAndCourseId(Long userId, Long courseId);
    List<CourseBadgeAward> findByUserIdOrderByAwardedAtDesc(Long userId);
}
