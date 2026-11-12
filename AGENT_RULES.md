# AGENT RULES — ShopSmart

You are building ShopSmart. Read `README.md` and the relevant file in `docs/` before every task.

## General
1. Follow the docs exactly. If a doc is ambiguous, state your assumption briefly, then proceed. Do not invent features outside the current sub-phase.
2. Work only on the current sub-phase. Do not refactor unrelated code.
3. After every task: run the build, run tests, start the app, and report what you verified.
4. Keep commits small. Suggest a commit message at the end of each sub-phase.
5. Never hardcode secrets. Use environment variables (see docs/07-DEPLOYMENT.md).

## Backend (Spring Boot)
- Java 21, Maven, base package `com.shopsmart`; sub-packages: `config, security, auth, user, product, category, cart, wishlist, order, event, review, recommendation, common`.
- Layering: Controller -> Service -> Repository. Controllers never touch repositories.
- Use DTOs (Java records) for all API input/output. Never expose JPA entities.
- Validation with `jakarta.validation`; global `@RestControllerAdvice` returning the standard error format in docs/04-API-SPEC.md.
- Schema changes ONLY through Flyway migrations (`src/main/resources/db/migration/V{n}__desc.sql`). Set `spring.jpa.hibernate.ddl-auto=validate`.
- Passwords hashed with BCrypt. JWT secret from env.
- Money is `NUMERIC(10,2)` / `BigDecimal`. Timestamps are `TIMESTAMPTZ` / `Instant`.
- Write unit tests for services and `@WebMvcTest`/integration tests for key controllers. Recommendation scoring MUST have unit tests.
- Use constructor injection, Lombok allowed, no field injection.
- Service methods that return DTOs must be @Transactional and build the DTO inside the transaction, because open-in-view is off. Every new endpoint needs at least one test that runs WITHOUT a surrounding test transaction.

## Frontend (React)
- Vite + JavaScript, functional components and hooks only.
- Folder layout: `src/{api,components,pages,context,hooks,utils,assets}`.
- All HTTP calls go through one Axios instance in `src/api/client.js` (adds JWT, handles 401).
- Styling: Tailwind CSS only, following docs/06-UI-UX-GUIDE.md tokens. No inline style hacks.
- Every data view needs: loading skeleton, empty state, error state.
- Must be responsive (mobile first) and keyboard accessible (labels, alt text, focus rings).
- No hardcoded API URLs: use `import.meta.env.VITE_API_BASE_URL`.

## Definition of Done (per sub-phase)
- [ ] Builds without errors or warnings that matter
- [ ] All tests pass
- [ ] App runs locally; feature manually verified
- [ ] No console errors in browser / no stack traces in server log
- [ ] Docs updated if a contract changed
