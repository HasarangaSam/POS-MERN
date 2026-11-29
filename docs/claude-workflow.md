# Working on this repo with Claude Code

## Daily loop
1. Create a branch: `git switch -c feat/<name>`.
2. Start in **plan mode** (Shift+Tab, or the mode picker in the desktop app) and describe the feature. Review the plan before Claude edits anything.
3. Let Claude implement. Skills such as `api-endpoint`, `ui-component` and `security-check` load automatically when relevant.
4. Ask for verification: "run lint, typecheck and tests in server and client".
5. Run `/code-review`, or ask the `code-reviewer` subagent to review the diff.
6. Commit (Conventional Commits), push, open a PR, and wait for CI to go green before merging.
7. Run `/clear` before starting the next feature.

## Saving tokens
- Keep CLAUDE.md short. Put detail in `docs/` or skills, which load only when needed.
- `.claude/settings.json` denies reading `node_modules`, `dist`, lockfiles and `.env`.
- Point Claude at exact files ("edit `server/src/modules/products/products.service.ts`") instead of "find where…".
- One feature per conversation. Use `/clear` between features and `/compact` if a session runs long.
- Use the `code-reviewer` subagent for reviews. It runs on a cheaper model and keeps the noise out of the main chat.
- Prefer the `gh` CLI over a GitHub MCP, and the read-only MongoDB MCP over dumping data into chat.

## MCP servers (`.mcp.json`)
- **mongodb** (read-only): inspect collections and indexes on the dev Atlas DB. It needs `MDB_MCP_CONNECTION_STRING` set in your shell environment. Never commit that value.
- **playwright**: drive the running client to check UI flows.

## Useful prompts
- "Use the api-endpoint skill to add `PATCH /products/:id/stock`."
- "Run the security-check skill on the current diff."
- "Build the PaymentModal following the ui-component and design-system skills."
