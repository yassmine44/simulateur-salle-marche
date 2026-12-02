export type LearningSectionType = 'OBJECTIVES' | 'CONCEPT' | 'GLOSSARY' | 'EXAMPLE' | 'SUMMARY';
export type LearningDiagramTemplate = 'FLOW' | 'CONCEPT' | 'CANDLESTICKS' | 'DRAWDOWN';
export interface LearningSection { id: string; title: string; type: LearningSectionType; body: string; }
export interface LearningResource { id: string; title: string; url: string; kind: 'PDF' | 'LINK'; }
export interface LearningDiagramNode { id: string; label: string; explanation: string; }
export interface LearningDiagram { id: string; title: string; template: LearningDiagramTemplate; nodes: LearningDiagramNode[]; }
export interface MiniQuizQuestion { id: string; sectionId: string; question: string; options: string[]; }
export interface AdminMiniQuizQuestion extends MiniQuizQuestion { correctIndex: number; explanation: string; }
export interface LearningContent { sections: LearningSection[]; resources: LearningResource[]; diagrams: LearningDiagram[]; miniQuiz: AdminMiniQuizQuestion[]; }
export interface StudentLearningContent extends Omit<LearningContent, 'miniQuiz'> { miniQuiz: MiniQuizQuestion[]; }
export interface MiniQuizResult { questionId: string; correct: boolean; correctIndex: number; explanation: string; sectionId: string; }
export interface ExamQuestion { id: string; question: string; options: string[]; correctIndex: number; explanation: string; }
export interface ExamQuestionView { id: string; question: string; options: string[]; }
export interface AdminExam { courseId: number; version: number; passPercent: number; badgeKey: string; badgeTitle: string; badgeDescription: string; questions: ExamQuestion[]; createdAt: string; }
export interface ExamDraft { passPercent: number; badgeKey: string; badgeTitle: string; badgeDescription: string; questions: ExamQuestion[]; }
export interface StudentExam { courseId: number; courseTitle: string; version: number; passPercent: number; completedLessons: number; requiredLessons: number; eligible: boolean; badgeKey: string; badgeTitle: string; questions: ExamQuestionView[]; }
export interface ExamAnswer { questionId: string; selectedIndex: number; }
export interface ExamQuestionResult { questionId: string; question: string; selectedIndex: number; correctIndex: number; correct: boolean; explanation: string; }
export interface CourseBadge { key: string; title: string; description: string; courseId: number; courseTitle: string; awardedAt: string; }
export interface ExamAttempt { id: number; requestId: string; courseId: number; courseTitle: string; version: number; scorePercent: number; passPercent: number; passed: boolean; evaluatedAt: string; results: ExamQuestionResult[]; badge: CourseBadge | null; newlyAwarded: boolean; replayed: boolean; }
