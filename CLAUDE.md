# CLAUDE.md

This file provides guidance for AI assistants (Claude and others) working in this repository.

## Repository Status

This is a newly initialized repository with no source code yet. As the project evolves, update this file to reflect the actual stack, conventions, and workflows.

## General Principles

- Prefer editing existing files over creating new ones
- Do not add features, comments, or error handling beyond what is explicitly requested
- Do not create documentation files unless explicitly asked
- Keep changes minimal and focused on the task at hand
- Avoid speculative abstractions or premature generalization

## Git Workflow

### Branch
All development happens on the branch specified in the session context. Never push to `main` or `master` without explicit permission.

### Commits
- Write clear, descriptive commit messages that explain *why*, not just *what*
- Stage specific files by name rather than `git add -A` or `git add .`
- Never skip pre-commit hooks (`--no-verify`)

### Push
```bash
git push -u origin <branch-name>
```
Retry up to 4 times with exponential backoff (2s, 4s, 8s, 16s) on network failure.

### Pull Requests
Do not create a pull request unless the user explicitly asks for one.

## File Conventions

Once a stack is chosen, document here:
- **Language/runtime**: (e.g., Node 20, Python 3.12, Go 1.22)
- **Formatter**: (e.g., Prettier, Black, gofmt)
- **Linter**: (e.g., ESLint, Ruff, golangci-lint)
- **Test runner**: (e.g., Jest, pytest, go test)
- **Build tool**: (e.g., Vite, esbuild, Make)

## Development Commands

Populate this section once the project is initialized:

```bash
# Install dependencies
# <command here>

# Run tests
# <command here>

# Build
# <command here>

# Lint / format
# <command here>
```

## Security

- Never commit secrets, credentials, or `.env` files
- Validate all user input at system boundaries
- Avoid command injection, SQL injection, XSS, and other OWASP Top 10 issues
- Do not introduce backwards-compatibility shims for code that hasn't shipped

## Updating This File

When the project structure becomes clear, replace the placeholder sections above with accurate information covering:
1. Directory layout and purpose of each top-level folder
2. Actual development commands
3. Testing conventions and how to run the test suite
4. Deployment or release process
5. Any domain-specific conventions for this codebase
