# React + Node.js Web Application — Technology Stack & Development Standards

## 1. Frontend

* React.js
* TypeScript
* Vite
* Tailwind CSS
* shadcn/ui
* React Router
* TanStack Query
* Zustand
* React Hook Form
* Zod

### Frontend Rules

* Use TypeScript throughout the frontend.
* Create reusable components instead of duplicating UI code.
* Keep components modular and maintainable.
* Use React hooks appropriately.
* Keep API communication separate from UI components.
* Use TanStack Query for server/API state.
* Use Zustand only for global client-side state where required.
* Use React Hook Form + Zod for forms and validation.
* Do not put business logic directly inside large UI components.

---

# 2. UI / UX DESIGN SYSTEM

The entire application MUST use **one consistent visual design system**.

The AI must NOT create a different visual style for different pages.

## Design Consistency

Every page must share:

* Same typography
* Same font family
* Same font sizes
* Same spacing system
* Same border radius
* Same button styles
* Same input styles
* Same card styles
* Same table styles
* Same modal/dialog styles
* Same dropdown styles
* Same colors
* Same shadows
* Same icons
* Same loading states
* Same error states
* Same empty states

## Component First Rule

Before creating a new UI element, check whether an existing component can be reused.

Create reusable components such as:

* Button
* Input
* Select
* Checkbox
* Radio
* Switch
* Modal
* Dialog
* Drawer
* Dropdown
* Tooltip
* Card
* Badge
* Alert
* Table
* Pagination
* Tabs
* Breadcrumb
* Navbar
* Sidebar
* Header
* Footer
* Search
* Date picker
* File uploader
* Loading skeleton
* Empty state
* Error state
* Confirmation dialog

Do not create duplicate versions of the same component.

## Design Tokens

Define centralized design tokens for:

* Primary color
* Secondary color
* Background
* Foreground/text
* Muted text
* Border
* Success
* Warning
* Error
* Info
* Border radius
* Shadows
* Spacing
* Typography

Do not hardcode random colors throughout individual components.

Use the centralized theme/design system.

## Responsive Design

Every page must work properly on:

* Desktop
* Laptop
* Tablet
* Mobile

Use responsive Tailwind utilities.

Do not create separate completely different implementations for desktop and mobile unless absolutely necessary.

## UI Quality

The interface should feel like one professionally designed product.

Avoid:

* Random colors
* Excessive gradients
* Inconsistent spacing
* Different button designs
* Different card designs
* Different border radiuses
* Oversized headings
* Unnecessary animations
* Excessive shadows
* Cluttered layouts

Use animations only when they improve UX.

---

# 3. Backend

* Node.js
* Express.js
* TypeScript
* REST API
* Zod validation
* Prisma ORM
* MySQL

Architecture:

```text
Route
  ↓
Controller
  ↓
Service
  ↓
Prisma
  ↓
MySQL
```

Controllers should remain thin.

Business logic must primarily exist in service layers.

---

# 4. Database

* MySQL
* Prisma ORM
* Prisma migrations

Rules:

* Use proper relational database design.
* Use foreign keys where appropriate.
* Add indexes to frequently queried fields.
* Avoid unnecessary duplicate data.
* Use transactions for operations requiring atomicity.
* Never expose database credentials to the frontend.
* Never allow the frontend to directly access MySQL.

---

# 5. SECURITY

Security is a mandatory requirement.

The application must follow secure-by-default practices.

## Authentication

* Use secure authentication.
* Passwords must NEVER be stored in plain text.
* Use Argon2id or bcrypt for password hashing.
* Use secure session handling or properly implemented JWT authentication.
* Never store sensitive authentication secrets in source code.
* Implement logout/invalidation correctly.
* Implement account/session expiration where appropriate.

## Authorization

Implement proper role-based access control where required.

Example:

```text
Super Admin
Admin
Manager
Employee
Customer
```

Every protected API endpoint must verify authorization.

Do NOT rely only on frontend route protection.

Frontend:

```text
User → React → Protected Page
```

Backend must independently verify:

```text
Request
 ↓
Authentication
 ↓
Authorization
 ↓
Permission check
 ↓
Controller
```

Never trust permissions supplied by the client.

## API Security

Implement:

* Authentication middleware
* Authorization middleware
* Request validation
* Rate limiting
* CORS configuration
* Security headers
* Request size limits
* Proper HTTP status codes
* Centralized error handling
* Input sanitization where appropriate

Never expose:

* Database errors
* Stack traces
* Internal file paths
* API secrets
* Authentication secrets
* Server configuration

to users in production.

## Input Validation

Validate all external input.

Validate:

* Request body
* Query parameters
* URL parameters
* File uploads
* Form submissions

Use Zod on the API boundary.

Never assume frontend validation is sufficient.

Frontend validation improves UX.

Backend validation provides security.

## SQL Injection

Never construct SQL queries using unsafe string concatenation.

Use Prisma parameterized queries.

Raw SQL should only be used when necessary and must use safe parameterization.

## XSS Protection

Prevent user-controlled content from being rendered as executable HTML.

Do not use `dangerouslySetInnerHTML` unless absolutely necessary and the content has been properly sanitized.

Escape/sanitize user-generated HTML where required.

## CSRF

If cookie-based authentication is used:

* Implement appropriate CSRF protection.
* Configure SameSite cookies correctly.
* Use secure cookies in production.

## Cookies

Authentication cookies should use:

```text
HttpOnly
Secure
SameSite
```

where appropriate.

Never store highly sensitive authentication tokens in insecure browser storage when a safer cookie-based architecture is appropriate.

## CORS

Never use unrestricted CORS in production.

Avoid:

```text
Access-Control-Allow-Origin: *
```

for authenticated APIs.

Allow only trusted frontend origins.

Example:

```text
https://example.com
```

## Rate Limiting

Implement rate limiting for sensitive endpoints such as:

* Login
* Registration
* Password reset
* OTP
* API endpoints
* Contact forms
* Public submission endpoints

Use Redis-backed rate limiting when required for scalable deployments.

## Password Security

Password requirements should be reasonable and secure.

Never:

* Log passwords
* Return passwords in API responses
* Store plaintext passwords
* Send passwords through insecure URLs

## Secrets

Never hardcode:

* Database passwords
* JWT secrets
* API keys
* SMTP passwords
* OAuth secrets
* Cloud storage credentials
* Payment gateway secrets

Use environment variables.

Example:

```env
DATABASE_URL=
JWT_SECRET=
REDIS_URL=
S3_ACCESS_KEY=
S3_SECRET_KEY=
```

Never commit `.env` files to GitHub.

---

# 6. File Upload Security

For file uploads:

* Validate file type.
* Validate file size.
* Do not trust the filename extension.
* Generate safe filenames.
* Prevent executable file uploads.
* Store uploaded files outside executable server directories where possible.
* Scan files when required by the application.
* Restrict upload permissions.
* Use cloud object storage for production when appropriate.

---

# 7. Error Handling

Use centralized backend error handling.

Development:

```text
Detailed errors
```

Production:

```text
Safe user-friendly errors
```

Never expose internal stack traces or database errors to users.

Use consistent API responses.

Example:

```json
{
  "success": false,
  "message": "Unable to process your request",
  "error": "VALIDATION_ERROR"
}
```

---

# 8. Logging & Monitoring

Implement structured logging.

Log useful information such as:

* Request ID
* HTTP method
* Endpoint
* Response status
* Execution time
* Important system errors

Do NOT log:

* Passwords
* Authentication tokens
* API secrets
* Payment card information
* Sensitive personal data

---

# 9. Frontend Security

The frontend must:

* Never contain private API keys.
* Never contain database credentials.
* Never contain server secrets.
* Never assume frontend authorization is sufficient.
* Handle expired authentication gracefully.
* Handle API errors safely.
* Avoid exposing sensitive information in local storage where possible.

---

# 10. API Architecture

Use versioned APIs when appropriate:

```text
/api/v1/auth
/api/v1/users
/api/v1/products
/api/v1/orders
/api/v1/customers
```

Use consistent HTTP methods:

```text
GET
POST
PUT/PATCH
DELETE
```

Use consistent response structures.

---

# 11. Project Structure

Recommended structure:

```text
project/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── store/
│   │   ├── utils/
│   │   ├── types/
│   │   └── lib/
│   │
│   └── package.json
│
├── backend/
│   ├── src/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── middleware/
│   │   ├── validators/
│   │   ├── utils/
│   │   ├── config/
│   │   └── types/
│   │
│   └── package.json
│
├── prisma/
│   └── schema.prisma
│
├── .env.example
├── .gitignore
└── README.md
```

---

# 12. Development Environment

Development machine:

```text
MacBook
├── Node.js
├── React
├── TypeScript
├── Vite
├── Express.js
├── MySQL
├── Prisma
├── Redis
└── Git
```

Use separate development and production configurations.

---

# 13. Production Environment

Hosting:

```text
Hostinger Unlimited
```

Production:

```text
React production build
        ↓
Hostinger

Node.js + Express
        ↓
Hostinger Node.js environment

MySQL
        ↓
Production database
```

Use HTTPS everywhere.

---

# 14. Environment Configuration

Maintain separate environments:

```text
.env.development
.env.production
.env.example
```

Never commit actual production secrets.

The repository should contain:

```text
.env.example
```

with placeholder values only.

---

# 15. Git & Deployment

Use GitHub for source control.

Development:

```text
Code
 ↓
Test locally
 ↓
Git commit
 ↓
GitHub
 ↓
Production deployment
```

Before deployment:

* Run TypeScript checks
* Run linting
* Run tests
* Build frontend
* Build backend
* Run database migrations
* Verify environment variables
* Check production configuration

---

# 16. Testing

Use:

* Vitest
* React Testing Library
* Playwright

Test:

* Authentication
* Authorization
* Forms
* API validation
* CRUD operations
* Important business logic
* Critical user flows

---

# 17. Performance

The application should be optimized for performance.

Use:

* Lazy loading
* Code splitting
* Image optimization
* Pagination
* Database indexes
* API caching where appropriate
* Redis where beneficial
* Efficient database queries
* Avoid unnecessary React renders

Do not optimize prematurely at the expense of maintainability.

---

# 18. AI Coding Rules

The AI coding agent MUST follow these rules:

1. Do not change the technology stack without explicit approval.
2. Do not introduce unnecessary dependencies.
3. Reuse existing components before creating new ones.
4. Follow the existing design system.
5. Never create a page with a different visual style.
6. Never hardcode secrets.
7. Never bypass authentication or authorization.
8. Validate all backend input.
9. Never trust frontend permissions.
10. Follow the established folder architecture.
11. Keep frontend and backend responsibilities separate.
12. Write production-quality code.
13. Handle loading, error, success, and empty states consistently.
14. Make all UI responsive.
15. Before modifying an existing component, check how it is used elsewhere.
16. Avoid breaking existing functionality.
17. Prefer small, maintainable changes.
18. Do not duplicate components or business logic.
19. Do not remove security controls to make development easier.
20. When adding a new feature, integrate it into the existing design system rather than creating a separate visual style.

# Core Principle

The application should look and behave as if it was designed and developed by **one professional product team**.

Every new feature must follow the existing:

**Architecture + Security + Design System + Coding Standards + UX Patterns**

Do not introduce a new pattern when an existing project pattern already solves the problem.
