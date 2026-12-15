# Agent guidance

Read [docs/agent-rules.md](docs/agent-rules.md) before any task. Commands: `just install`, `just dev`, `just verify`, `just browser`, `just openspec`.

A portfolio optimiser that accepts stock listings and configurable investment options

## Workflow

Use openspec for spec driven development
Use convention commits spec for version control

Prefer existing project code, standard libraries, and maintained tools or frameworks. Write custom implementations where those options do not meet the project's requirements.

Apply Robert C. Martin's Clean Code and Clean Architecture: use domain names and focused responsibilities, and keep dependencies pointing toward the domain. Keep portfolio calculations independent of UI, storage, and market-data providers. Introduce boundaries where they protect those responsibilities.
