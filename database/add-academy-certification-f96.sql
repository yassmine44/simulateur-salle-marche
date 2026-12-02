-- F9.6 additive schema. Review/backup the target PostgreSQL database first.
-- This script creates only new Academy tables; it does not alter or delete existing rows.
CREATE TABLE IF NOT EXISTS academy_lesson_learning_content (
    id BIGSERIAL PRIMARY KEY,
    lesson_id BIGINT NOT NULL UNIQUE,
    content_json TEXT NOT NULL,
    CONSTRAINT fk_academy_learning_content_lesson FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS academy_course_exam_versions (
    id BIGSERIAL PRIMARY KEY,
    course_id BIGINT NOT NULL,
    version INTEGER NOT NULL CHECK (version > 0),
    pass_percent INTEGER NOT NULL CHECK (pass_percent BETWEEN 50 AND 100),
    badge_key VARCHAR(80) NOT NULL,
    badge_title VARCHAR(120) NOT NULL,
    badge_description VARCHAR(500) NOT NULL,
    questions_json TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_academy_exam_course_version UNIQUE (course_id, version)
);

CREATE TABLE IF NOT EXISTS academy_course_exam_attempts (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    course_id BIGINT NOT NULL,
    course_title VARCHAR(150) NOT NULL,
    exam_version_id BIGINT NOT NULL,
    request_id UUID NOT NULL,
    answers_json TEXT NOT NULL,
    score_percent INTEGER NOT NULL CHECK (score_percent BETWEEN 0 AND 100),
    passed BOOLEAN NOT NULL,
    evaluated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_academy_exam_attempt_request UNIQUE (user_id, request_id),
    CONSTRAINT fk_academy_exam_attempt_version FOREIGN KEY (exam_version_id) REFERENCES academy_course_exam_versions(id)
);

CREATE INDEX IF NOT EXISTS ix_academy_exam_attempt_user_course_date
    ON academy_course_exam_attempts (user_id, course_id, evaluated_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS academy_course_badge_awards (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    course_id BIGINT NOT NULL,
    course_title VARCHAR(150) NOT NULL,
    exam_version_id BIGINT NOT NULL,
    badge_key VARCHAR(80) NOT NULL,
    badge_title VARCHAR(120) NOT NULL,
    badge_description VARCHAR(500) NOT NULL,
    awarded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_academy_course_badge_user_course UNIQUE (user_id, course_id)
);

CREATE INDEX IF NOT EXISTS ix_academy_course_badge_user_awarded
    ON academy_course_badge_awards (user_id, awarded_at DESC);
