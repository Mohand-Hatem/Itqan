import type { CreateNotificationInput } from "./notifications.service.js";

/**
 * The FR-N03 "important" notifications: stored for the bell, pushed over SSE, and emailed.
 * The UI renders text from `type` and `data`; title and body are a plain fallback.
 */

export const gradeReleasedNotification = (
  userId: string,
  quiz: { id: string; title: string },
): CreateNotificationInput => ({
  userId,
  type: "grade_released",
  title: quiz.title,
  body: "Your grade is available.",
  data: { quizId: quiz.id, quizTitle: quiz.title },
  sendEmail: true,
});

export const courseAccessNotification = (
  userId: string,
  course: { id: string; title: string; tenantId: string },
): CreateNotificationInput => ({
  tenantId: course.tenantId,
  userId,
  type: "course_access",
  title: course.title,
  body: "You now have access to this course.",
  data: { courseId: course.id, courseTitle: course.title },
  sendEmail: true,
});

export const deviceRequestDecidedNotification = (
  userId: string,
  request: {
    id: string;
    type: "device_change" | "sign_out_other";
    status: "approved" | "rejected";
  },
): CreateNotificationInput => ({
  userId,
  type: "device_request_decided",
  title: request.status === "approved" ? "Request approved" : "Request rejected",
  body: "Your device request has been decided.",
  data: { requestId: request.id, requestType: request.type, status: request.status },
  sendEmail: true,
});

export const examOpeningNotification = (
  userId: string,
  quiz: {
    id: string;
    title: string;
    durationMin: number;
    opensAt: Date;
    closesAt: Date | null;
    course: { title: string };
  },
): CreateNotificationInput => ({
  userId,
  type: "exam_opening",
  title: quiz.title,
  body: "The exam is open.",
  data: {
    quizId: quiz.id,
    quizTitle: quiz.title,
    courseTitle: quiz.course.title,
    opensAt: quiz.opensAt.toISOString(),
    closesAt: quiz.closesAt?.toISOString() ?? null,
    durationMin: quiz.durationMin,
  },
  sendEmail: true,
});

/**
 * Staff notifications (step 9.3): bell and SSE only, no email. Sent to every active teacher and
 * assistant of the academy through NotificationsService.stageForStaff, so they carry no userId.
 */
export type StaffNotificationInput = Omit<CreateNotificationInput, "userId" | "sendEmail">;

/** A student opened a device change, sign-out or general request. */
export const deviceRequestOpenedNotification = (
  request: {
    id: string;
    type: "device_change" | "sign_out_other" | "general";
    message: string | null;
  },
  studentName: string,
): StaffNotificationInput => ({
  type: "device_request_opened",
  title: studentName,
  body: "A student opened a request.",
  data: { requestId: request.id, requestType: request.type, studentName, message: request.message },
});

const EXCERPT_LENGTH = 200;

/** A student asked (or replied) under a lesson. */
export const lessonQuestionNotification = (
  comment: { id: string; body: string },
  lesson: { id: string; courseId: string; title: string },
  studentName: string,
): StaffNotificationInput => ({
  type: "lesson_question",
  title: lesson.title,
  body: "A student asked a question.",
  data: {
    commentId: comment.id,
    contentItemId: lesson.id,
    courseId: lesson.courseId,
    lessonTitle: lesson.title,
    studentName,
    excerpt:
      comment.body.length > EXCERPT_LENGTH
        ? `${comment.body.slice(0, EXCERPT_LENGTH)}…`
        : comment.body,
  },
});

/** Staff replied to a student's question under a lesson (in-app + SSE, no email). */
export const lessonReplyNotification = (
  userId: string,
  reply: { id: string; parentId: string; body: string },
  lesson: { id: string; courseId: string; title: string },
  staffName: string,
): CreateNotificationInput => ({
  userId,
  type: "lesson_reply",
  title: lesson.title,
  body: "Staff replied to your question.",
  data: {
    commentId: reply.id,
    parentId: reply.parentId,
    contentItemId: lesson.id,
    courseId: lesson.courseId,
    lessonTitle: lesson.title,
    staffName,
    excerpt:
      reply.body.length > EXCERPT_LENGTH
        ? `${reply.body.slice(0, EXCERPT_LENGTH)}…`
        : reply.body,
  },
});

/** A manual-release quiz closed and its grades wait for staff. */
export const quizClosedNotification = (
  quiz: { id: string; title: string },
  counts: { submitted: number; enrolled: number },
): StaffNotificationInput => ({
  type: "quiz_closed",
  title: quiz.title,
  body: "The quiz closed. The grades are waiting for you to release them.",
  data: { quizId: quiz.id, quizTitle: quiz.title, ...counts },
});
