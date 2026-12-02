import { AcademyBadge, AcademyProfile, MissionSubmissionWithProfiles } from './academy-mission.service';
import { buildAchievementCelebration, evaluateOfficialMissionAchievement, officialMissionFeedback } from './academy-achievements';

const missionIds = ['protect-capital', 'fee-trap', 'survive-crash'];
const badgeDefinitions: AcademyBadge[] = [
  { key: 'risk-guardian', title: 'Risk Guardian', description: 'Gestion du risque.', condition: 'Réussite officielle.', earned: false, awardedAt: null },
  { key: 'cost-analyst', title: 'Cost Analyst', description: 'Analyse des frais.', condition: 'Réussite officielle.', earned: false, awardedAt: null },
  { key: 'crash-survivor', title: 'Crash Survivor', description: 'Résilience.', condition: 'Réussite officielle.', earned: false, awardedAt: null },
  { key: 'academy-mission-master', title: 'Academy Mission Master', description: 'Trois missions.', condition: 'Toutes réussies.', earned: false, awardedAt: null }
];

function profile(totalXp: number, passed: string[], earnedBadgeKeys: string[]): AcademyProfile {
  return {
    totalXp,
    level: { key: 'explorer', title: 'Explorateur', minimumXp: 0, nextLevelXp: 100, progressPercent: 0, xpWithinLevel: 0, xpToNextLevel: 100 },
    badges: badgeDefinitions.map(badge => ({ ...badge, earned: earnedBadgeKeys.includes(badge.key), awardedAt: earnedBadgeKeys.includes(badge.key) ? '2026-01-01T00:00:00Z' : null })),
    competencies: [],
    missions: missionIds.map(missionId => ({ missionId, title: missionId, scenarioVersion: '1.0', attemptCount: 0, bestScorePercent: null, lastScorePercent: null, lastPassed: null, lastCompletedAt: null, competencies: [], everPassed: passed.includes(missionId) }))
  };
}

function context(missionId: string, previous: AcademyProfile | null, current: AcademyProfile | null, passed = true, replayed = false): MissionSubmissionWithProfiles {
  return {
    submission: { attempt: { id: 1, clientAttemptId: 'attempt-1', missionId, scenarioVersion: '1.0', completedAt: '2026-01-02T00:00:00Z', scorePercent: passed ? 100 : 60, passed, answers: {}, criteria: [] }, replayed },
    previousProfile: previous,
    currentProfile: current
  };
}

describe('Academy official achievement evaluation', () => {
  it('confirms a first mission badge and reports the actual XP delta', () => {
    const before = profile(0, [], []);
    const after = profile(100, ['protect-capital'], ['risk-guardian']);
    const evaluated = evaluateOfficialMissionAchievement('protect-capital', context('protect-capital', before, after));

    expect(evaluated.newlyUnlockedBadges.map(badge => badge.title)).toEqual(['Risk Guardian']);
    expect(evaluated.newlyAwardedXp).toBe(100);
    expect(buildAchievementCelebration('Protège ton capital', evaluated)?.badges[0].key).toBe('risk-guardian');
  });

  it('reports an already-earned badge without creating a second celebration', () => {
    const current = profile(100, ['protect-capital'], ['risk-guardian']);
    const evaluated = evaluateOfficialMissionAchievement('protect-capital', context('protect-capital', current, current));

    expect(evaluated.newlyUnlockedBadges).toEqual([]);
    expect(evaluated.newlyAwardedXp).toBe(0);
    expect(buildAchievementCelebration('Protège ton capital', evaluated)).toBeNull();
    expect(officialMissionFeedback(evaluated)).toBe('Mission réussie ! Ton badge est déjà obtenu.');
  });

  it('never assigns a badge to a failed official attempt', () => {
    const before = profile(0, [], []);
    const after = profile(0, [], []);
    const evaluated = evaluateOfficialMissionAchievement('fee-trap', context('fee-trap', before, after, false));

    expect(evaluated.newlyUnlockedBadges).toEqual([]);
    expect(buildAchievementCelebration('Le piège des frais', evaluated)).toBeNull();
    expect(officialMissionFeedback(evaluated)).toContain('critères officiels à travailler');
  });

  it('celebrates the master badge only when the official profile newly unlocks it', () => {
    const before = profile(200, ['protect-capital', 'fee-trap'], ['risk-guardian', 'cost-analyst']);
    const after = profile(300, missionIds, ['risk-guardian', 'cost-analyst', 'crash-survivor', 'academy-mission-master']);
    const evaluated = evaluateOfficialMissionAchievement('survive-crash', context('survive-crash', before, after));
    const celebration = buildAchievementCelebration('Survivre au crash', evaluated);

    expect(celebration?.masterUnlocked).toBeTrue();
    expect(celebration?.badges.map(badge => badge.key)).toEqual(['crash-survivor', 'academy-mission-master']);
    expect(celebration?.newlyAwardedXp).toBe(100);
  });

  it('does not infer a reward when a profile snapshot is unavailable', () => {
    const current = profile(100, ['protect-capital'], ['risk-guardian']);
    const evaluated = evaluateOfficialMissionAchievement('protect-capital', context('protect-capital', null, current));

    expect(evaluated.verified).toBeFalse();
    expect(evaluated.newlyUnlockedBadges).toEqual([]);
    expect(evaluated.newlyAwardedXp).toBeNull();
    expect(buildAchievementCelebration('Protège ton capital', evaluated)).toBeNull();
    expect(officialMissionFeedback(evaluated)).toBe('Mission réussie ! Ton résultat officiel est enregistré.');
  });

  it('does not announce a newly earned badge when the post-submission profile cannot be confirmed', () => {
    const before = profile(0, [], []);
    const evaluated = evaluateOfficialMissionAchievement('protect-capital', context('protect-capital', before, null));

    expect(evaluated.verified).toBeFalse();
    expect(evaluated.newlyUnlockedBadges).toEqual([]);
    expect(buildAchievementCelebration('Protège ton capital', evaluated)).toBeNull();
    expect(officialMissionFeedback(evaluated)).toBe('Mission réussie ! Ton résultat officiel est enregistré.');
  });

  it('suppresses badge and XP celebrations for an idempotent replay', () => {
    const before = profile(0, [], []);
    const after = profile(100, ['protect-capital'], ['risk-guardian']);
    const evaluated = evaluateOfficialMissionAchievement('protect-capital', context('protect-capital', before, after, true, true));

    expect(evaluated.newlyUnlockedBadges).toEqual([]);
    expect(evaluated.newlyAwardedXp).toBe(0);
    expect(buildAchievementCelebration('Protège ton capital', evaluated)).toBeNull();
    expect(officialMissionFeedback(evaluated)).toContain('déjà enregistrée');
  });
});
