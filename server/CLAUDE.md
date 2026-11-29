# Server (Express 5 + Mongoose + Zod)

- Feature folder: `src/modules/<feature>/{schema,model,service,controller,routes,test}.ts`. Use the `api-endpoint` skill.
- Route chain: `authenticate → requireRole(...) → validate({ body, params, query }) → controller`.
- Controllers stay thin. Business rules go in services, which throw `AppError` (`src/lib/AppError.ts`) and never `res.status()`.
- Express 5 makes `req.query` read-only, so parsed query lives in `res.locals.query`.
- Async handlers need no wrapper (Express 5 forwards rejected promises).
- Responses: `res.json({ data, meta? })`. Errors go through `errorHandler`.
- Use `logger` (`src/lib/logger.ts`), never `console.*`.
- Multi-document writes (checkout, void) use `mongoose.startSession()` + `withTransaction`.
- Tests: Vitest + Supertest. DB tests use `mongodb-memory-server` replica set (`src/test/db.ts`, added with the first model).
- Imports have no file extensions (tsup/tsx bundler resolution).
