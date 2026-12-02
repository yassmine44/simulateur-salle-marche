import {
  AcademyBadge,
  MissionSubmissionWithProfiles
} from './academy-mission.service';

const MISSION_BADGE_KEYS: Record<string, string> = {
  'protect-capital': 'risk-guardian',
  'fee-trap': 'cost-analyst',
  'survive-crash': 'crash-survivor'
};
const MASTER_BADGE_KEY = 'academy-mission-master';

export interface OfficialMissionAchievement {
  verified: boolean;
  passed: boolean;
  replayed: boolean;
  missionBadge: AcademyBadge | null;
  newlyUnlockedBadges: AcademyBadge[];
  newlyAwardedXp: number | null;
  missionWasAlreadyPassed: boolean;
}

export interface AchievementCelebration {
  missionTitle: string;
  badges: AcademyBadge[];
  newlyAwardedXp: number | null;
  masterUnlocked: boolean;
}

/** Derives celebration data only from the server attempt and official profile snapshots. */
export function evaluateOfficialMissionAchievement(
  missionId: string,
  context: MissionSubmissionWithProfiles
): OfficialMissionAchievement {
  const { submission, previousProfile, currentProfile } = context;
  const passed = submission.attempt.passed;
  const replayed = submission.replayed;
  const candidates = [MISSION_BADGE_KEYS[missionId], MASTER_BADGE_KEY].filter((key): key is string => !!key);
  const missionBadgeKey = MISSION_BADGE_KEYS[missionId];
  const missionBadge = currentProfile?.badges.find(badge => badge.key === missionBadgeKey) ?? null;

  const previousMission = previousProfile?.missions.find(mission => mission.missionId === missionId);
  const currentMission = currentProfile?.missions.find(mission => mission.missionId === missionId);
  const verified = !!previousProfile && !!currentProfile && !!previousMission && !!currentMission;
  const missionWasAlreadyPassed = !!previousMission?.everPassed;
  const newlyUnlockedBadges = !passed || replayed || !verified
    ? []
    : currentProfile!.badges.filter(badge =>
      candidates.includes(badge.key)
      && badge.earned
      && !previousProfile!.badges.some(previous => previous.key === badge.key && previous.earned)
    );
  const newlyAwardedXp = verified && passed && !replayed && !missionWasAlreadyPassed
    ? Math.min(100, Math.max(0, currentProfile!.totalXp - previousProfile!.totalXp))
    : verified ? 0 : null;

  return {
    verified,
    passed,
    replayed,
    missionBadge,
    newlyUnlockedBadges,
    newlyAwardedXp,
    missionWasAlreadyPassed
  };
}

export function buildAchievementCelebration(
  missionTitle: string,
  achievement: OfficialMissionAchievement
): AchievementCelebration | null {
  if (!achievement.passed || achievement.replayed || achievement.newlyUnlockedBadges.length === 0) return null;
  return {
    missionTitle,
    badges: achievement.newlyUnlockedBadges,
    newlyAwardedXp: achievement.newlyAwardedXp,
    masterUnlocked: achievement.newlyUnlockedBadges.some(badge => badge.key === MASTER_BADGE_KEY)
  };
}

export function officialMissionFeedback(achievement: OfficialMissionAchievement): string {
  if (!achievement.passed) return 'Mission non validée cette fois. Les critères officiels à travailler sont indiqués ci-dessous.';
  if (achievement.replayed) return 'Cette tentative était déjà enregistrée. Aucune nouvelle récompense n’a été attribuée.';
  if (achievement.missionWasAlreadyPassed && achievement.missionBadge?.earned) {
    return 'Mission réussie ! Ton badge est déjà obtenu.';
  }
  return 'Mission réussie ! Ton résultat officiel est enregistré.';
}
