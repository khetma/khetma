# Contributing

Thank you for helping. Everyone is welcome, in Arabic or English, under the [code of conduct](CODE_OF_CONDUCT.md).

## How a change gets in

1. **Find or open an issue.** For a small fix you can skip this.
2. **Fork** the repository, set it up with the steps in [README.md](README.md), and make your change on a branch of its own.
3. **Open a pull request** to `main`. Keep it to one thing, so it is easy to review.
4. **The checks run** and a maintainer reads it. They may ask for changes. Push them to the same branch.
5. **A maintainer merges it.** Nobody else can change `main`.

You need no keys to work on the app: listening, meanings and sign-in are simply hidden without them.

## Before you open a pull request

1. Read [PRODUCT.md](PRODUCT.md) and [DESIGN.md](DESIGN.md). For a new feature or a visible change, open an issue first so we can agree on it.
2. Run the checks in the README. GitHub runs the same ones.
3. For visible changes, look at the page in Arabic and English, dark and light, on a phone and a computer. Add a screenshot.

## Some things to know

- **Never edit `data/quran`.** The text must stay exactly as Tanzil published it, and a test checks that.
- **Every text is in both languages**, in `messages/ar.json` and `messages/en.json`. If you don't write Arabic, say so and someone will help.
- **Database changes** are a new file in `db/migrations`. Never change a file that has already been released. The previous version keeps running for a moment during an update, so a change must not break it.
- **Every server action is public.** Check its input, limit how often it runs, and prove the caller's right inside the SQL, as the others do. In the browser, call it through `callAction`, so pages opened before an update recover.
- **No real names or khatma links** in issues, tests or screenshots.

By contributing, you agree that your work is released under the [MIT licence](LICENSE).
