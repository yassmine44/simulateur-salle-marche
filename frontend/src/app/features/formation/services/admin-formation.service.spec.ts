import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminFormationService } from './admin-formation.service';

describe('AdminFormationService', () => {
  let service: AdminFormationService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AdminFormationService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads official course and publication fields with authenticated credentials', () => {
    service.listCourses().subscribe(courses => {
      expect(courses[0].published).toBeFalse();
      expect(courses[0].category).toBe('Risque');
    });
    const request = http.expectOne('http://localhost:8081/api/admin/formation/courses');
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBeTrue();
    request.flush([{
      id: 1, title: 'Risque', description: 'Gérer le risque', level: 'INTERMEDIATE',
      category: 'Risque', displayOrder: 1, published: false, lessonCount: 0, lessons: []
    }]);
  });

  it('sends the real draft publication status and order using the existing API contract', () => {
    service.updateCourse({
      id: 2, title: 'Cours', description: 'Description', level: 'BEGINNER', category: 'Bases',
      displayOrder: 2, published: false, lessonCount: 1, lessons: []
    }).subscribe();
    const courseRequest = http.expectOne('http://localhost:8081/api/admin/formation/courses/2');
    expect(courseRequest.request.method).toBe('PUT');
    expect(courseRequest.request.body).toEqual({
      title: 'Cours', description: 'Description', level: 'BEGINNER', category: 'Bases',
      displayOrder: 2, published: false
    });
    courseRequest.flush({
      id: 2, title: 'Cours', description: 'Description', level: 'BEGINNER', category: 'Bases',
      displayOrder: 2, published: false, lessonCount: 0, lessons: []
    });
  });

  it('sends correct quiz answer and explanation in the existing lesson payload', () => {
    service.createLesson(2, {
      id: null, title: 'Position sizing', content: 'Contenu', durationMinutes: 8,
      displayOrder: 1, videoUrl: '', quiz: [{
        question: 'Quel risque ?', options: ['1 %', '5 %'], correctIndex: 0,
        explanation: 'Le risque dépend du budget défini.'
      }]
    }).subscribe();

    const request = http.expectOne('http://localhost:8081/api/admin/formation/courses/2/lessons');
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBeTrue();
    expect(request.request.body.quiz[0]).toEqual({
      question: 'Quel risque ?', options: ['1 %', '5 %'], correctIndex: 0,
      explanation: 'Le risque dépend du budget défini.'
    });
    request.flush({
      id: 2, title: 'Cours', description: 'Description', level: 'BEGINNER', category: 'Bases',
      displayOrder: 2, published: false, lessonCount: 0, lessons: []
    });
  });

  it('loads and saves structured lesson content and creates immutable final exam versions', () => {
    const learningContent = { sections: [], resources: [], diagrams: [], miniQuiz: [] };
    service.learningContent(7).subscribe(value => expect(value.sections).toEqual([]));
    const read = http.expectOne('http://localhost:8081/api/admin/formation/lessons/7/learning-content');
    expect(read.request.withCredentials).toBeTrue();
    read.flush(learningContent);

    service.saveLearningContent(7, learningContent).subscribe();
    const save = http.expectOne('http://localhost:8081/api/admin/formation/lessons/7/learning-content');
    expect(save.request.method).toBe('PUT');
    expect(save.request.body).toEqual(learningContent);
    save.flush(learningContent);

    const draft = { passPercent: 80, badgeKey: 'course-1-mastery', badgeTitle: 'Maîtrise', badgeDescription: 'Réussite vérifiée.', questions: [] };
    service.saveCourseExam(1, draft).subscribe();
    const exam = http.expectOne('http://localhost:8081/api/admin/formation/courses/1/exam');
    expect(exam.request.method).toBe('PUT');
    expect(exam.request.body.passPercent).toBe(80);
    exam.flush({ courseId: 1, version: 1, ...draft, createdAt: '2026-01-01T00:00:00Z' });
  });
});
