# Contributing

Thank you for helping. Set the project up with the steps in [README.md](README.md).

Before you open a pull request:

1. Read [PRODUCT.md](PRODUCT.md) and [DESIGN.md](DESIGN.md). For a new feature or a visible change, open an issue first so we can agree on it.
2. Run the checks in the README. GitHub runs the same ones.
3. For visible changes, look at the page in Arabic and English, dark and light, on a phone and a computer. Add a screenshot.

Some things to know:

- **Never edit `data/quran`.** The text must stay exactly as Tanzil published it, and a test checks that.
- **Every text is in both languages**, in `messages/ar.json` and `messages/en.json`. If you don't write Arabic, say so and someone will help.
- **Database changes** are a new file in `db/migrations`. Never change a file that has already been released.
- **Every server action is public.** Check its input, limit how often it runs, and prove the caller's right inside the SQL, as the others do.
- **No real names or khatma links** in issues, tests or screenshots.

By contributing, you agree that your work is released under the [MIT licence](LICENSE).
