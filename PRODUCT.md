# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Students who need to submit academic requests, attach supporting files, and follow the status and conversation from a phone or computer.
- CRADT and administrative staff who review and route requests, communicate with students, and manage service configuration.
- Course coordinators who handle requests within their authorized course scope.
- Technical administrators who configure the application and manage access without implicit access to academic documents.

These roles and workflows are inferred from the application routes, authorization code, and repository documentation. Institutional role assignments should be confirmed by the project owner.

## Product Purpose

Chat Request helps students request academic services digitally and gives authorized teams a shared place to review requests, exchange messages, and track the process.

## Positioning

The student-facing request flow is organized as a guided conversation, with the request record, attachments, and follow-up kept connected to the same service process.

## Operating Context

- Students sign in with institution-provisioned accounts and use the guided chat to start requests.
- Services may require dynamic answers, an academic enrollment, supporting documents, and a published service window.
- Students revisit request details, messages, events, and status after submission.
- Staff work in role- and course-scoped areas for request handling, configuration, and reporting.
- This repository represents an MVP; no production deployment, institutional approval, or production data is evidenced here.

## Capabilities and Constraints

Repository routes and code include student authentication, a conversational request flow, draft support, configurable service forms and calendars, attachments, request details and history, messaging, response templates, knowledge articles, privacy flows, notifications, coordination and administration screens.

The redesign must preserve existing route behavior, role restrictions, backend contracts, validations, and factual content. It changes presentation and interaction clarity only; it must not imply that an unpublished service is available or invent institutional rules, metrics, testimonials, or official integrations.

## Brand Commitments

- Keep the product name Chat Request.
- Preserve the Jacaréu mascot asset already used by the project.
- Keep the recognizable institutional green direction used in the current product. The exact official IFPE brand specification was not supplied, so the palette must not be described as an official institutional standard.
- Use clear Brazilian Portuguese for student and staff interfaces.

## Evidence on Hand

- Frontend routes and reusable components under `frontend/app/` and `frontend/components/`.
- Backend routes, controllers, policies, and tests in the repository.
- Existing Jacaréu images under `frontend/public/`.
- Existing browser QA specs under `frontend/e2e/`.
- No approved production screenshots, official brand manual, or real institutional metrics were supplied for this redesign.

## Product Principles

1. Keep the student request journey conversational and resumable.
2. Make the next useful action and current request state clear.
3. Preserve privacy and role-based access in every surface.
4. Keep staff screens efficient for repeated operational work.
5. Work well on narrow screens and with keyboard and assistive technology.
