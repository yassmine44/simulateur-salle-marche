# SIX7 Academy progression rules (F5.2)

Academy progression is derived from the official, authenticated rows in `academy_mission_attempts`. No XP, badge, user ID, or score is accepted from the browser. The existing Gamification module remains a separate simulated-portfolio challenge system.

## XP and levels

Each of the three stable mission IDs (`protect-capital`, `fee-trap`, `survive-crash`) contributes 100 XP once, when at least one persisted server evaluation has `passed = true`. Failed attempts contribute zero. Further attempts do not add XP. The total is recomputed from all current and historical mission rows, so F5.1 attempts are included automatically and retries or reused idempotency keys cannot multiply rewards. No reward table is needed.

| XP | Level |
| ---: | --- |
| 0–99 | Explorateur |
| 100–199 | Apprenti Trader |
| 200–299 | Analyste de Marché |
| 300+ | Stratège Academy |

The final level has no next-level threshold; its progress indicator is complete for the current three-mission catalogue.

## Badges

- `risk-guardian`: first official success of `protect-capital`.
- `cost-analyst`: first official success of `fee-trap`.
- `crash-survivor`: first official success of `survive-crash`.
- `academy-mission-master`: official success of all three missions.

Individual award dates use the earliest persisted successful attempt timestamp. The master badge uses the latest of those three first-success timestamps: the recorded date on which the last required mission was completed. Locked badges have no date.

## Competencies and limits

- `risk-management` uses the best official score from `protect-capital` or `survive-crash`.
- `transaction-costs` uses the best official score from `fee-trap`.
- `drawdown-resilience` uses the best official score from `survive-crash`.

An unattempted competency has a null score and is labelled **Non évaluée**. Score bands are `<60` **À renforcer**, `60–79` **En développement**, and `80–100` **Solide sur les scénarios évalués**. These are summaries of the mission rubric only, not broad measures of financial or professional competence. Mission completion remains a separate all-criteria-passed flag.

## API

Authenticated, account-scoped endpoint: `GET /api/academy/missions/profile`. It returns the derived XP and level, all four badge states and dates, three competency states/scores, and summaries for all three missions. Existing `/progress`, `/summary`, and `/attempts` contracts remain available.
