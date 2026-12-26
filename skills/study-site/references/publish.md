# Publishing and the admin panel

The site is plain files plus one small function for the admin panel. It works without any of the settings below; then there are no statistics, and everything else is the same.

## First time (Vercel)

The student signs in to their own account; you never handle passwords. In the site folder:

```
npm i -g vercel
vercel login
vercel deploy --prod
```

For the admin panel, in the Vercel dashboard of the project:

1. **Storage**: add a Redis database from the marketplace (Upstash has a free plan) and connect it to the project. It sets `KV_REST_API_URL` and `KV_REST_API_TOKEN` by itself.
2. **Settings, Environment Variables**: the student adds `STUDY_ADMIN_PASSWORD` with a long password, 12 characters or more. They type it there themselves. It is never written in a file or a chat.
3. If the site has its own domain, add `SITE_URL` with the full address, such as `https://example.com`. Face ID sign-in depends on it.
4. Deploy again. The panel is at `/admin`.

Plans and menus of these services change. If a step does not match what the student sees, check the current documentation.

## Before each publish

1. `build.py` has nothing WRONG.
2. `npm test` passes, if anything in `server` changed.
3. Look at the changed pages locally.
4. If someone else may have published since, compare the live `data/content.json` with yours first.
5. Deploy, open the live address, and check one changed thing there.

## What the panel gives

- **Overview**: people online, visitors for 14 days, most opened pages.
- **Questions**: the ones answered wrong most often. Use it: a question that most people miss is either a hard idea that needs a better picture, or a bad question.
- **Inbox**: reports about a question, and notes.
- **Notice**: a message that opens for every visitor, line by line. The owner writes the words. Offer layout or a correction, and do not publish text they have not approved.
- **Pause**: closes the site for a time with a message. The panel stays open.
- **Hidden sections**: shows or hides each fold.
- **Face ID or fingerprint**: turn it on once on each device.

It counts visits and answers without names. A small line tells visitors this. Keep it.

## Do not publish

Passwords, `.env` files, `sources/`, students' names or phone numbers, private notes. `.vercelignore` keeps `sources` out of the deployment. If the project goes to GitHub too, `.gitignore` does the same there, but it does not cover `app/pages` and `app/papers`: add those if the slides may not be shared.

## Telling classmates

When the student asks for a message: short, plain, what is in the site in numbers, what changed, the link if they want it. Write it in the way they talk, without emoji unless they use them.
