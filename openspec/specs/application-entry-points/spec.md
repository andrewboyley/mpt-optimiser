# application-entry-points Specification

## Purpose

TBD - created by archiving change retire-legacy-python. Update Purpose after archive.

## Requirements

### Requirement: Verify preservation before retiring legacy entry points

The legacy Python application SHALL be removed from `main` only after explicit approval of the preservation source, remote branch and exact removal scope. Before removal, the remote branch SHALL be verified to point at the approved commit, and every approved path SHALL exist with identical contents in that commit and the pre-cutover tree.

#### Scenario: Approval or preservation verification is missing

- **WHEN** approval is missing, the remote ref cannot be verified at the approved SHA, or an approved path is missing or differs
- **THEN** no legacy application file is removed

### Requirement: Document the supported application entry point

After retirement, the repository SHALL document the Svelte web app as the supported application on `main` and direct users who need the legacy Python application to the verified preservation branch.

#### Scenario: A user needs to run the former Python application

- **WHEN** a user consults the README on `main` after retirement
- **THEN** the README identifies the supported web workflow and provides the verified preservation branch for the former Python entry points
