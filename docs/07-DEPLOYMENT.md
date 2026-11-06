# 07 — Deployment Guide

## 1. Environment Variables
### Backend
| Var | Example | Notes |
|---|---|---|
| SPRING_PROFILES_ACTIVE | `prod` | `dev` locally |
| DB_URL | `jdbc:postgresql://host:5432/shopsmart` | Add `?sslmode=require` on cloud DBs |
| DB_USERNAME / DB_PASSWORD | – | never commit |
| JWT_SECRET | 32+ random chars | `openssl rand -base64 48` |
| JWT_EXPIRATION_MS | `86400000` | 24h |
| CORS_ALLOWED_ORIGINS | `https://shopsmart.vercel.app` | comma-separated |
| PORT | `8080` | Render/Railway inject their own |
### Frontend
| Var | Example |
|---|---|
| VITE_API_BASE_URL | `https://shopsmart-api.onrender.com/api` |

Provide `.env.example` files for both apps. Add `.env` to `.gitignore`.

## 2. Local Development (docker-compose.yml)
Host port 5433 is used to avoid clashing with a locally installed PostgreSQL.
```yaml
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_DB: shopsmart
      POSTGRES_USER: shopsmart
      POSTGRES_PASSWORD: shopsmart
    ports: ["5433:5432"]
    volumes: [pgdata:/var/lib/postgresql/data]
volumes:
  pgdata:
```
Run: `docker compose up -d` -> backend `./mvnw spring-boot:run` -> frontend `npm run dev`.

## 3. Backend Dockerfile (multi-stage)
```dockerfile
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q dependency:go-offline
COPY src ./src
RUN mvn -q clean package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java","-jar","app.jar"]
```

## 4. Frontend Dockerfile (optional, if not using Vercel/Netlify)
```dockerfile
FROM node:20 AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_API_BASE_URL
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf   # include: try_files $uri /index.html;
EXPOSE 80
```

## 5. Free-Tier Hosting Plan
1. **Database:** create a PostgreSQL project on Neon or Supabase; copy host/user/password; use the pooled or direct connection string.
2. **Backend:** push repo to GitHub -> Render "Web Service" (Docker, root dir `backend`) or Railway. Set env vars above. Health check path `/actuator/health` (add Spring Actuator). Flyway runs automatically on first boot.
3. **Frontend:** Vercel/Netlify, root dir `frontend`, build `npm run build`, output `dist`, set `VITE_API_BASE_URL`. Add SPA rewrite (`/* -> /index.html`).
4. **CORS:** set `CORS_ALLOWED_ORIGINS` to the deployed frontend URL; redeploy backend.
5. **Seed:** enable demo seed once via env `SHOPSMART_SEED=true`, then turn it off. Change admin password immediately.

## 6. Production Checklist
- [ ] `ddl-auto=validate`, Swagger disabled or protected in prod
- [ ] Strong `JWT_SECRET`, default admin password changed
- [ ] HTTPS only, CORS limited to frontend URL
- [ ] Actuator exposes only `health`
- [ ] Connection pool sized for free tier (max 5)
- [ ] Render free tier sleeps: first request may take ~30–60 s (mention in README)
- [ ] Frontend shows friendly error if API unreachable

## 7. CI (optional)
GitHub Actions: on push -> backend `mvn test`, frontend `npm ci && npm run build`.
