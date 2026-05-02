import { buildRecommendations } from './recommendations.js';

describe('buildRecommendations', () => {
  it('prioritizes courses with lower completion when suggesting next lesson', () => {
    const courses = [
      {
        courseId: 1,
        title: 'Almost done',
        completionPercent: 90,
        lessons: [
          { id: 10, title: 'A', sortOrder: 0, estimatedMinutes: 10, completed: true },
          { id: 11, title: 'B', sortOrder: 1, estimatedMinutes: 10, completed: false },
        ],
      },
      {
        courseId: 2,
        title: 'Just started',
        completionPercent: 10,
        lessons: [
          { id: 20, title: 'X', sortOrder: 0, estimatedMinutes: 5, completed: false },
        ],
      },
    ];
    const recs = buildRecommendations({ courses, recentLessonIds: [], limit: 5 });
    expect(recs[0].courseId).toBe(2);
    expect(recs[0].lessonId).toBe(20);
  });

  it('returns empty when all lessons complete', () => {
    const courses = [
      {
        courseId: 1,
        title: 'Done',
        completionPercent: 100,
        lessons: [{ id: 1, title: 'A', sortOrder: 0, estimatedMinutes: 1, completed: true }],
      },
    ];
    expect(buildRecommendations({ courses, recentLessonIds: [], limit: 5 })).toEqual([]);
  });
});
