# Up the Leagues

A football club career game powered by quizzes. Each quiz is a match, and good results earn promotion.

Play it at https://sgoodwin-cloud.github.io/up-the-leagues/. The first match is still being built.

Start with [DESIGN.md](DESIGN.md). The questions are in `packs/`.

The app has no build step. To try it on a computer with Node 22, run `node tools/serve.mjs`. `npm test` runs the tests, `npm run check` checks the question packs and the offline file list, and `npm run test:browser` tests the app in a browser (run `npm ci` first).
