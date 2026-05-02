/**
 * Adaptive next-step suggestions from enrollment progress and recent activity.
 */
export function buildRecommendations({
  courses,
  recentLessonIds = [],
  limit = 5,
}) {
  const suggestions = [];

  for (const course of courses) {
    const incomplete = (course.lessons ?? []).filter((l) => !l.completed);
    const nextLesson = incomplete.sort((a, b) => a.sortOrder - b.sortOrder)[0];
    if (!nextLesson) continue;

    let priority = 50;
    if (course.completionPercent < 40) priority += 20;
    if (recentLessonIds.includes(nextLesson.id)) priority += 15;
    if (course.completionPercent > 80) priority -= 10;

    suggestions.push({
      courseId: course.courseId,
      courseTitle: course.title,
      lessonId: nextLesson.id,
      lessonTitle: nextLesson.title,
      estimatedMinutes: nextLesson.estimatedMinutes,
      reason:
        course.completionPercent === 0
          ? 'Start this course to build momentum.'
          : course.completionPercent < 40
            ? 'Focus here — completion is still early in this course.'
            : 'Continue your streak in this course.',
      priority,
    });
  }

  return suggestions
    .sort((a, b) => b.priority - a.priority)
    .slice(0, limit)
    .map(({ priority, ...rest }) => rest);
}
