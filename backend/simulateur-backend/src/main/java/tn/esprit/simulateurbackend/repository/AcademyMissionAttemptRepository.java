package tn.esprit.simulateurbackend.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.simulateurbackend.entity.AcademyMissionAttempt;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AcademyMissionAttemptRepository
        extends JpaRepository<AcademyMissionAttempt, Long> {

    Optional<AcademyMissionAttempt> findByUser_IdAndClientAttemptId(
            Long userId,
            UUID clientAttemptId
    );

    List<AcademyMissionAttempt> findByUser_IdOrderByCompletedAtDescIdDesc(
            Long userId
    );

    List<AcademyMissionAttempt> findByUser_IdAndMissionIdOrderByCompletedAtDescIdDesc(
            Long userId,
            String missionId
    );
}
