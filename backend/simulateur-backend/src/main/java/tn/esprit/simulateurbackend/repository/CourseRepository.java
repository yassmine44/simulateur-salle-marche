package tn.esprit.simulateurbackend.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

import tn.esprit.simulateurbackend.entity.Course;

import java.util.List;
import java.util.Optional;

public interface CourseRepository
        extends JpaRepository<Course, Long> {

    List<Course> findByPublishedTrueOrderByDisplayOrderAsc();

    // Vue admin : toutes les formations
    List<Course> findAllByOrderByDisplayOrderAsc();

    // Academy
    Optional<Course> findFirstByTitleIgnoreCase(String title);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Course c where c.id = :id")
    Optional<Course> findByIdForUpdate(@Param("id") Long id);

    // Actuariat : initialisation des formations
    boolean existsByTitle(String title);
}