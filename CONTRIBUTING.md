# Contributing to MPT Optimiser

Open a GitHub issue for bugs or feature requests. Include the expected behavior
and, for bugs, how to reproduce it with synthetic holdings. Keep broker
statements, account details, and personal portfolio data out of issues and pull
requests. For security issues, follow [SECURITY.md](SECURITY.md).

1. Follow the [quick start](README.md#quick-start) and create a branch.
2. For behavior changes, start with an [OpenSpec change](openspec/changes/)
   describing the intended behavior. Keep portfolio calculations independent
   of the UI, storage, and market-data provider.
3. Run `npm run lint`, `npm run format:check`, `npm run check`,
   `npm run test:unit`, and `npm run build`. For changes to browser behavior,
   run the relevant [browser tests](README.md#tests) with offline fixtures.
4. Open a pull request describing the change and the checks you ran. Use
   [Conventional Commits](https://www.conventionalcommits.org/) for commit
   messages, for example `fix: preserve cached history after a failed refresh`.
