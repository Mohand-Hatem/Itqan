import fs from "node:fs";
import path from "node:path";

interface OpenApiParameter {
  in: string;
  name: string;
  example?: unknown;
  description?: string;
  required?: boolean;
}

interface OpenApiOperation {
  summary?: string;
  description?: string;
  parameters?: OpenApiParameter[];
  requestBody?: {
    content?: {
      "application/json"?: {
        schema?: unknown;
      };
    };
  };
}

interface OpenApiDoc {
  openapi: string;
  info: { title: string; version: string; description: string };
  paths: Record<string, Record<string, OpenApiOperation>>;
}

const openApiPath = path.resolve("docs/api/openapi.json");
const openApiDoc: OpenApiDoc = JSON.parse(fs.readFileSync(openApiPath, "utf8"));

// Sample request bodies tailored for every write endpoint
const sampleBodies: Record<string, Record<string, unknown>> = {
  // 1. Auth (Better Auth)
  "POST /api/auth/sign-in/email": {
    email: "admin@itqan.local",
    password: "AdminPassword123!",
  },
  "POST /api/auth/sign-in/student": {
    email: "student@demo.local",
    password: "StudentPassword123!",
  },
  "POST /api/auth/sign-up/email": {
    name: "New Student",
    email: "newstudent@demo.local",
    password: "Password123!",
  },
  "POST /api/auth/forget-password": {
    email: "user@demo.local",
  },
  "POST /api/auth/reset-password": {
    newPassword: "NewStrongPassword123!",
  },
  "POST /api/auth/two-factor/enable": {
    password: "AdminPassword123!",
  },
  "POST /api/auth/two-factor/verify-totp": {
    code: "123456",
  },
  "POST /api/auth/two-factor/disable": {
    password: "AdminPassword123!",
  },

  // 2. Super Admin
  "POST /api/admin/tenants": {
    name: "Physics Academy",
    slug: "physics-academy",
    teacherEmail: "physics-teacher@example.com",
    teacherName: "Ustaz Physics",
    temporaryPassword: "Password123!",
  },
  "PATCH /api/admin/tenants/{id}": {
    name: "Updated Physics Academy",
    slug: "physics-academy",
    pausedRoles: [],
  },
  "PATCH /api/admin/users/{id}": {
    status: "active",
  },

  // 3. Courses
  "POST /api/courses": {
    title: "Introductory Physics",
    description: "Foundational mechanics, forces, and motion.",
  },
  "PATCH /api/courses/{id}": {
    title: "Advanced Physics Mechanics",
    description: "Updated course syllabus and topics.",
  },

  // 4. Content Items
  "POST /api/content-items": {
    courseId: "01a1e35d-7c19-72b7-9e6d-81beef82fc92",
    parentId: null,
    title: "Chapter 1: Newton's Laws",
    kind: "chapter",
    sortOrder: 1,
  },
  "PATCH /api/content-items/{id}": {
    title: "Chapter 1: Newton's Laws of Motion (Revised)",
    sortOrder: 1,
  },

  // 5. Lessons Progress & Comments
  "PUT /api/progress/{itemId}": {
    completed: true,
  },
  "POST /api/content-items/{id}/comments": {
    content: "Could you please explain problem #3 in this lecture?",
    parentId: null,
  },
  "PATCH /api/comments/{id}": {
    content: "Updated comment text: I understand question 3 now, thank you!",
  },

  // 6. Question Banks & Questions
  "POST /api/question-banks": {
    title: "Mechanics Question Bank",
    description: "Kinematics, dynamics, and energy questions.",
    courseId: null,
  },
  "PATCH /api/question-banks/{id}": {
    title: "Mechanics & Optics Bank",
    description: "Updated question bank description.",
  },
  "POST /api/question-banks/{bankId}/questions": {
    title: "Calculate acceleration from velocity",
    text: "A car accelerates from 0 to 60 km/h in 5 seconds. What is its acceleration?",
    type: "single",
    difficulty: "medium",
    points: 5,
    options: [
      { text: "3.33 m/s²", isCorrect: true },
      { text: "12 m/s²", isCorrect: false },
      { text: "1.5 m/s²", isCorrect: false },
    ],
    explanation: "a = Delta v / Delta t = (16.67 m/s) / 5s = 3.33 m/s².",
  },
  "PATCH /api/questions/{id}": {
    points: 10,
    difficulty: "hard",
  },

  // 7. Quizzes
  "POST /api/quizzes": {
    title: "Midterm Physics Exam",
    description: "Mandatory midterm exam covering chapters 1 through 4.",
    courseId: "01a1e35d-7c19-72b7-9e6d-81beef82fc92",
    durationMinutes: 60,
    maxAttempts: 1,
    gradeRelease: "on_submit",
    reviewMode: "full",
    selection: "manual",
    questionIds: [],
  },
  "PATCH /api/quizzes/{id}": {
    title: "Midterm Physics Exam (Updated)",
    durationMinutes: 75,
  },
  "POST /api/quizzes/{id}/attempts": {},
  "PUT /api/attempts/{id}/answers/{questionId}": {
    selectedOptionIds: ["01a1e35d-7c19-72b7-9e6d-81beef82fc99"],
  },
  "POST /api/attempts/{id}/extend": {
    additionalMinutes: 15,
  },
  "POST /api/attempts/{id}/extend-time": {
    additionalMinutes: 15,
  },
  "POST /api/attempts/{id}/move-device": {
    reason: "Battery died during exam",
  },
  "POST /api/attempts/{id}/transfer-device": {
    reason: "Computer crashed during exam",
  },

  // 8. Students & Access
  "PATCH /api/students/{membershipId}": {
    maxDevices: 2,
    phone: "+201012345678",
  },
  "POST /api/students/{membershipId}/enrollments": {
    courseId: "01a1e35d-7c19-72b7-9e6d-81beef82fc92",
  },

  // 9. Invitations & Access Codes
  "POST /api/invitations": {
    email: "student.invited@example.com",
    courseId: "01a1e35d-7c19-72b7-9e6d-81beef82fc92",
  },
  "POST /api/invitations/accept": {
    token: "sample-invitation-token-12345",
  },
  "POST /api/register": {
    token: "sample-invitation-token-12345",
    name: "Invited Student",
    password: "Password123!",
  },
  "POST /api/code-batches": {
    name: "Spring Semester Physical Cards",
    count: 20,
    courseId: "01a1e35d-7c19-72b7-9e6d-81beef82fc92",
  },
  "POST /api/codes/redeem": {
    code: "MATH-XXXX-YYYY",
  },
  "POST /api/register-with-code": {
    code: "MATH-XXXX-YYYY",
    name: "Student Name",
    email: "newstudent@example.com",
    password: "Password123!",
  },

  // 10. Support & Device Requests
  "POST /api/device-requests": {
    message: "I bought a new laptop and need to bind my account to it.",
  },
  "POST /api/signout-requests": {
    message: "I left my account logged in at a public cyber cafe.",
  },
  "POST /api/support-requests": {
    type: "general",
    message: "I have a question about the grading of quiz 2.",
  },
  "POST /api/support-requests/{id}/approve": {
    response: "Request approved. Your new device is now active.",
  },
  "POST /api/support-requests/{id}/reject": {
    response: "Request rejected due to policy violations.",
  },
  "POST /api/support-requests/{id}/close": {
    response: "Issue resolved.",
  },

  // 11. Announcements, Settings & Uploads
  "POST /api/announcements": {
    title: "Exam Schedule Announced",
    content: "The final physics exam will take place next Sunday at 10:00 AM.",
  },
  "PATCH /api/settings": {
    name: "Demo Academy",
    contactEmail: "support@demo.academy",
    themeColor: "#2563EB",
  },
  "POST /api/uploads": {
    fileName: "lecture-notes.pdf",
    contentType: "application/pdf",
    sizeBytes: 1048576,
    purpose: "content",
  },
  "POST /api/uploads/{id}/confirm": {},
  "POST /api/assistants": {
    email: "assistant@demo.local",
    name: "Teacher Assistant Omar",
    password: "AssistantPassword123!",
  },
  "PATCH /api/notifications/read": {
    notificationIds: ["01a1e35d-7c19-72b7-9e6d-81beef82fc00"],
  },
};

function determineFolder(path: string): string {
  if (path.startsWith("/api/auth")) return "1. Authentication (Better Auth)";
  if (path.startsWith("/api/admin")) return "2. Super Admin";
  if (path.startsWith("/api/me")) return "3. Profile & Devices";
  if (path.startsWith("/api/courses") || path.startsWith("/api/content-items") || path.startsWith("/api/progress"))
    return "4. Courses & Content";
  if (path.startsWith("/api/question-banks") || path.startsWith("/api/questions"))
    return "5. Question Banks & Questions";
  if (path.startsWith("/api/quizzes") || path.startsWith("/api/attempts"))
    return "6. Quizzes & Exams";
  if (path.startsWith("/api/students") || path.startsWith("/api/enrollments"))
    return "7. Students & Enrollments";
  if (path.startsWith("/api/invitations") || path.startsWith("/api/code-batches") || path.startsWith("/api/codes") || path.startsWith("/api/register"))
    return "8. Invitations & Access Codes";
  if (path.startsWith("/api/support-requests") || path.startsWith("/api/device-requests") || path.startsWith("/api/signout-requests") || path.startsWith("/api/devices"))
    return "9. Support & Device Management";
  if (path.startsWith("/api/announcements") || path.startsWith("/api/comments") || path.startsWith("/api/notifications") || path.startsWith("/api/sse"))
    return "10. Announcements & Notifications";
  if (path.startsWith("/api/settings") || path.startsWith("/api/public") || path.startsWith("/api/uploads") || path.startsWith("/api/assistants") || path.startsWith("/api/analytics") || path.startsWith("/api/audit-logs") || path.startsWith("/api/health"))
    return "11. Academy Settings & System";
  return "12. Other Endpoints";
}

function buildHeaders(method: string, path: string): Array<{ key: string; value: string; description?: string }> {
  const headers: Array<{ key: string; value: string; description?: string }> = [];

  // Determine host: admin vs tenant
  if (path.startsWith("/api/admin")) {
    headers.push({ key: "Host", value: "{{adminHost}}", description: "Super Admin Host (admin.localhost)" });
  } else if (path.startsWith("/api/auth/sign-in/email")) {
    headers.push({ key: "Host", value: "{{adminHost}}", description: "Admin Host or Tenant Host" });
  } else {
    headers.push({ key: "Host", value: "{{tenantHost}}", description: "Tenant Host (e.g. demo.localhost)" });
  }

  // Auth Origin header for CSRF
  if (path.startsWith("/api/auth") && method !== "GET") {
    headers.push({ key: "Origin", value: "{{baseUrl}}", description: "Required for CSRF protection in Better Auth" });
  }

  // Content type for write operations
  if (["POST", "PUT", "PATCH"].includes(method)) {
    headers.push({ key: "Content-Type", value: "application/json" });
  }

  headers.push({ key: "Accept", value: "application/json" });

  return headers;
}

interface PostmanBody {
  mode: "raw";
  raw: string;
  options: { raw: { language: "json" } };
}

interface PostmanItem {
  name: string;
  request: {
    method: string;
    header: ReturnType<typeof buildHeaders>;
    url: {
      raw: string;
      host: string[];
      path: string[];
      query?: Array<{ key: string; value: string; description: string; disabled: boolean }>;
      variable?: Array<{ key: string; value: string; description: string }>;
    };
    description: string;
    body?: PostmanBody;
  };
}

const folders: Record<string, PostmanItem[]> = {};

for (const [pathStr, pathItem] of Object.entries(openApiDoc.paths)) {
  const folderName = determineFolder(pathStr);
  if (!folders[folderName]) folders[folderName] = [];

  for (const [methodRaw, op] of Object.entries(pathItem)) {
    const method = methodRaw.toUpperCase();
    if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method)) continue;

    const opKey = `${method} ${pathStr}`;
    const headers = buildHeaders(method, pathStr);

    let bodyPayload: PostmanBody | undefined = undefined;
    if (["POST", "PUT", "PATCH"].includes(method)) {
      if (sampleBodies[opKey]) {
        bodyPayload = {
          mode: "raw",
          raw: JSON.stringify(sampleBodies[opKey], null, 2),
          options: { raw: { language: "json" } },
        };
      } else if (op.requestBody?.content?.["application/json"]?.schema) {
        // Fallback: create empty schema structure
        bodyPayload = {
          mode: "raw",
          raw: "{\n  \n}",
          options: { raw: { language: "json" } },
        };
      }
    }

    // Convert OpenAPI path params {id} to Postman :id
    const postmanPath = pathStr.replace(/\{([^}]+)\}/g, ":$1");
    const pathSegments = postmanPath.replace(/^\//, "").split("/");

    const parameters = op.parameters || [];
    const queryParams = parameters
      .filter((p) => p.in === "query")
      .map((p) => ({
        key: p.name,
        value: p.example !== undefined ? String(p.example) : "",
        description: p.description || "",
        disabled: !p.required,
      }));

    const pathVariables = parameters
      .filter((p) => p.in === "path")
      .map((p) => ({
        key: p.name,
        value: p.name === "id" ? "01a1e35d-7c19-72b7-9e6d-81beef82fc92" : "sample-param",
        description: p.description || "",
      }));

    const item = {
      name: op.summary || `${method} ${pathStr}`,
      request: {
        method,
        header: headers,
        url: {
          raw: `{{baseUrl}}${postmanPath}`,
          host: ["{{baseUrl}}"],
          path: pathSegments,
          query: queryParams.length ? queryParams : undefined,
          variable: pathVariables.length ? pathVariables : undefined,
        },
        description: op.description || "",
        body: bodyPayload,
      },
    };

    folders[folderName].push(item);
  }
}

const collectionItems = Object.keys(folders)
  .sort()
  .map((folderName) => ({
    name: folderName,
    item: folders[folderName],
  }));

const postmanCollection = {
  info: {
    _postman_id: "01a1e360-itqan-collection-v2",
    name: "Itqan LMS API (Postman & Apidog)",
    description:
      "Complete, production-ready API collection for Itqan LMS with all pre-configured headers, realistic sample request bodies for POST/PUT/PATCH, and environment variables.",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  variable: [
    {
      key: "baseUrl",
      value: "http://localhost:8080",
      type: "string",
      description: "Gateway URL (Nginx Docker on 8080 or API dev server on 4000)",
    },
    {
      key: "adminHost",
      value: "admin.localhost",
      type: "string",
      description: "Super Admin Host header",
    },
    {
      key: "tenantHost",
      value: "demo.localhost",
      type: "string",
      description: "Tenant Academy Host header (e.g. demo.localhost or math-ahmed.localhost)",
    },
  ],
  item: collectionItems,
};

const outputPath = path.resolve("docs/api/itqan.postman_collection.json");
fs.writeFileSync(outputPath, JSON.stringify(postmanCollection, null, 2), "utf8");

console.log(`Successfully generated Postman Collection at: ${outputPath}`);
console.log(`Total categories: ${collectionItems.length}`);
console.log(`Total endpoints: ${collectionItems.reduce((acc, f) => acc + f.item.length, 0)}`);
