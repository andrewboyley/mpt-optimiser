# HRP tests

From the repository root, with Node.js 22.12 or newer:

```sh
node --experimental-strip-types --test tests/hrp.test.ts
```

Node 22.12 prints an experimental-feature warning. The tests use the checked-in
Python reference fixture and do not require Python or additional packages.
To regenerate the fixture, install the exact versions listed in
`tests/hrp_reference.py`, then run:

```sh
python tests/hrp_reference.py > tests/hrp_reference.json
```
